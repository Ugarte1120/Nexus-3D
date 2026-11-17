"use server";

import { revalidatePath } from "next/cache";
import { getPrisma } from "@/db/client";
import { withBusinessTransaction } from "@/db/business-transaction";
import type { Prisma } from "@/generated/prisma/client";
import { requirePrimaryBusiness } from "@/db/primary-business";
import { slugifyProductName } from "@/domain/catalog/slugify";
import { toStoredMaterialQuantity } from "@/domain/catalog/material-quantity";
import { readyImageUploads, attachImageUploads, validateUploadIds, ProductImageUploadError } from "@/lib/catalog/product-image-uploads";
import { formId, formNumber, formText, optionalFormId, optionalFormText } from "@/domain/operations/form-values";
import { calculatePrice } from "@/domain/pricing/calculate-price";
import { isMachineTimeUnit, parseManualPrice } from "@/domain/pricing/price-selection";
import { requireAdministrator, requireAuthenticatedUser } from "@/lib/auth/require-authenticated-user";
import { createAdminClient } from "@/lib/supabase/admin";

export type ProductFormState = {
  status?: "error" | "success";
  message?: string;
  productId?: string;
  imageCount?: number;
};

const toCents = (value: number) => Math.round(value * 100);
class CategorySelectionError extends Error {}

async function uniqueSlug(prisma: Prisma.TransactionClient, businessId: string, name: string) {
  const base = slugifyProductName(name) || "producto";
  let candidate = base;
  let suffix = 2;
  while (await prisma.product.findFirst({ where: { businessId, slug: candidate }, select: { id: true } })) {
    candidate = `${base}-${suffix++}`;
  }
  return candidate;
}

export async function saveProduct(
  _previousState: ProductFormState,
  formData: FormData,
): Promise<ProductFormState> {
  const actor = await requireAdministrator();
  const business = await requirePrimaryBusiness();
  const prisma = getPrisma();

  try {
    if (actor.businessId !== business.id) throw new Error("Business mismatch");
    if (formData.getAll("images").some(value => value instanceof File && value.size > 0)) {
      return { status: "error", message: "Las imágenes deben subirse directamente antes de guardar el producto." };
    }
    const uploadIds = validateUploadIds(formData.getAll("imageUploadId"));
    const productId = optionalFormId(formData, "productId");
    const name = formText(formData, "name", 140);
    const category = formText(formData, "category", 80);
    const description = optionalFormText(formData, "description", 1000);
    const publicDescription = optionalFormText(formData, "publicDescription", 3000);
    const isPublished = formData.get("intent") === "publish";
    if (isPublished && !publicDescription) {
      return { status: "error", message: "Agrega una descripción pública antes de publicar." };
    }

    const materialIds = formData.getAll("materialId").filter((value): value is string => typeof value === "string" && Boolean(value));
    const quantities = formData.getAll("materialQuantity").filter((value): value is string => typeof value === "string");
    if (!materialIds.length || materialIds.length !== quantities.length) {
      return { status: "error", message: "Agrega al menos un material con su cantidad." };
    }
    if (new Set(materialIds).size !== materialIds.length) {
      return { status: "error", message: "Cada material solo puede aparecer una vez." };
    }
    const materialQuantities = quantities.map((quantity) => {
      const parsed = Number(quantity);
      if (!Number.isFinite(parsed) || parsed <= 0) throw new Error("Invalid material quantity");
      return parsed;
    });

    const printerId = formId(formData, "printerId");
    const [materials, printer, existingProduct] = await Promise.all([
      prisma.material.findMany({ where: { id: { in: materialIds }, businessId: business.id, isActive: true } }),
      prisma.printer.findFirst({ where: { id: printerId, businessId: business.id } }),
      productId
        ? prisma.product.findFirst({ where: { id: productId, businessId: business.id }, include: { images: true } })
        : null,
    ]);
    if (materials.length !== materialIds.length || !printer || (productId && !existingProduct)) {
      return { status: "error", message: "Verifica los materiales y la impresora seleccionados." };
    }
    const storedMaterialQuantities = materialIds.map((id, index) => {
      const material = materials.find((candidate) => candidate.id === id)!;
      return toStoredMaterialQuantity(materialQuantities[index], material.unit);
    });

    const machineMinutes = formNumber(formData, "machineMinutes", { integer: true });
    const machineTimeUnit = formData.get("machineTimeUnit") ?? "minutes";
    if (!isMachineTimeUnit(machineTimeUnit) || machineMinutes > 2_147_483_647) throw new Error("Invalid print time");
    const manualPriceValue = formData.get("manualPrice");
    if (manualPriceValue !== null && typeof manualPriceValue !== "string") throw new Error("Invalid manual price");
    const manualPriceCents = parseManualPrice(manualPriceValue ?? "");
    const laborMinutes = formNumber(formData, "laborMinutes", { integer: true });
    const additionalCost = formNumber(formData, "additionalCost");
    const failureRate = formNumber(formData, "failureRatePercent");
    const commission = formNumber(formData, "commissionPercent");
    const margin = formNumber(formData, "marginPercent");
    const materialCostCents = toCents(
      materialIds.reduce((sum, id, index) => {
        const material = materials.find((candidate) => candidate.id === id)!;
        return sum + Number(material.unitCost) * storedMaterialQuantities[index];
      }, 0),
    );
    const price = calculatePrice({
      materialCostCents,
      machineMinutes,
      machineHourlyCostCents: toCents(Number(printer.machineHourlyCost)),
      powerWatts: printer.powerWatts ?? 0,
      electricityRateCentsPerKwh: toCents(Number(business.electricityRate)),
      laborMinutes,
      laborHourlyCostCents: toCents(Number(business.laborHourlyCost)),
      additionalCostCents: toCents(additionalCost),
      failureRateBasisPoints: Math.round(failureRate * 100),
      salesCommissionBasisPoints: Math.round(commission * 100),
      targetMarginBasisPoints: Math.round(margin * 100),
    });

    const data = {
      name,
      printerId,
      category,
      description,
      publicDescription,
      machineMinutes,
      laborMinutes,
      machineTimeUnit,
      manualPrice: manualPriceCents === null ? null : (manualPriceCents / 100).toFixed(2),
      additionalCost: additionalCost.toString(),
      failureRateBasisPoints: Math.round(failureRate * 100),
      commissionBasisPoints: Math.round(commission * 100),
      targetMarginBasisPoints: Math.round(margin * 100),
      suggestedPrice: (price.suggestedPriceCents / 100).toFixed(2),
      isPublished,
      publishedAt: isPublished ? existingProduct?.publishedAt ?? new Date() : null,
    };

    const { product, imageCount } = await withBusinessTransaction(business.id, async tx => {
      const uploads = await readyImageUploads(tx, actor, uploadIds);
      // A retried creation after a lost response must update the first product,
      // not create a second product or attach the same images twice.
      const reused = [...new Set(uploads.filter(upload => upload.consumedAt).map(upload => upload.productId))];
      if (reused.length > 1) throw new ProductImageUploadError("Las imágenes ya pertenecen a otros productos.");
      const targetId = productId ?? reused[0] ?? null;
      if (uploads.some(upload => upload.productId && upload.productId !== targetId)) throw new ProductImageUploadError("La imagen pertenece a otro producto.");
      const current = targetId ? await tx.product.findFirst({ where: { id: targetId, businessId: business.id, isActive: true } }) : null;
      if (targetId && !current) throw new ProductImageUploadError("El producto no está disponible.");
      const selectedCategory = await tx.productCategory.findFirst({ where: { businessId: business.id, name: category } });
      if (!selectedCategory || (!selectedCategory.isActive && current?.category !== selectedCategory.name)) {
        throw new CategorySelectionError("Selecciona una categoría activa del catálogo. Puedes administrarlas en Configuración.");
      }
      const saved = targetId
      ? await tx.product.update({
          where: { id: targetId },
          data: {
            ...data,
            publishedAt: isPublished ? current?.publishedAt ?? new Date() : null,
            materials: {
              deleteMany: {},
              create: materialIds.map((materialId, index) => ({
                materialId,
                quantity: storedMaterialQuantities[index].toString(),
              })),
            },
          },
        })
      : await tx.product.create({
          data: {
            ...data,
            businessId: business.id,
            slug: await uniqueSlug(tx, business.id, name),
            materials: {
              create: materialIds.map((materialId, index) => ({
                materialId,
                quantity: storedMaterialQuantities[index].toString(),
              })),
            },
          },
        });
      return { product: saved, imageCount: await attachImageUploads(tx, saved, uploads) };
    });

    revalidatePath("/catalogo");
    revalidatePath("/productos");
    revalidatePath(`/productos/${product.slug}`);
    return { status: "success", message: isPublished ? "Producto guardado y publicado." : "Producto guardado como borrador.", productId: product.id, imageCount };
  } catch (error) {
    if (error instanceof CategorySelectionError) return { status: "error", message: error.message };
    if (error instanceof ProductImageUploadError) return { status: "error", message: error.message };
    console.error("Unable to save product");
    return { status: "error", message: "No fue posible guardar el producto. Revisa los valores e intenta nuevamente." };
  }
}

export async function deleteProductImage(formData: FormData) {
  await requireAuthenticatedUser();
  const business = await requirePrimaryBusiness();
  const prisma = getPrisma();
  const image = await prisma.productImage.findFirst({
    where: { id: formId(formData, "imageId"), product: { businessId: business.id } },
  });
  if (!image) throw new Error("Image not found");
  const supabase = createAdminClient();
  const { error } = await supabase.storage.from("product-images").remove([image.storagePath]);
  if (error) throw new Error("Unable to remove image");
  await prisma.productImage.delete({ where: { id: image.id } });
  revalidatePath("/catalogo");
}

export async function deleteProduct(formData: FormData) {
  await requireAuthenticatedUser();
  const business = await requirePrimaryBusiness();
  const prisma = getPrisma();
  const product = await prisma.product.findFirst({
    where: {
      id: formId(formData, "productId"),
      businessId: business.id,
      isActive: true,
    },
    select: { id: true, slug: true },
  });
  if (!product) throw new Error("Product not found");

  await prisma.product.update({
    where: { id: product.id },
    data: {
      isActive: false,
      isPublished: false,
      publishedAt: null,
    },
  });

  revalidatePath("/catalogo");
  revalidatePath("/productos");
  revalidatePath(`/productos/${product.slug}`);
}

export async function toggleProductPublication(formData: FormData) {
  await requireAuthenticatedUser();
  const business = await requirePrimaryBusiness();
  const product = await getPrisma().product.findFirst({
    where: { id: formId(formData, "productId"), businessId: business.id },
  });
  if (!product) throw new Error("Product not found");
  if (!product.isPublished && !product.publicDescription) {
    throw new Error("Add a public description before publishing");
  }
  await getPrisma().product.update({
    where: { id: product.id },
    data: {
      isPublished: !product.isPublished,
      publishedAt: product.isPublished ? null : product.publishedAt ?? new Date(),
    },
  });
  revalidatePath("/catalogo");
  revalidatePath("/productos");
}
