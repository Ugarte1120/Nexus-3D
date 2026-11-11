"use server";

import { revalidatePath } from "next/cache";
import { getPrisma } from "@/db/client";
import { withBusinessTransaction } from "@/db/business-transaction";
import { Prisma } from "@/generated/prisma/client";
import { requirePrimaryBusiness } from "@/db/primary-business";
import { formId, formNumber, formText, optionalFormId, optionalFormText } from "@/domain/operations/form-values";
import { InventoryMovementType, MeasurementUnit } from "@/generated/prisma/enums";
import { requireAuthenticatedUser } from "@/lib/auth/require-authenticated-user";

export async function createMaterial(formData: FormData) {
  await requireAuthenticatedUser();
  const business = await requirePrimaryBusiness();
  const unit = formText(formData, "unit", 20);
  if (!Object.values(MeasurementUnit).includes(unit as MeasurementUnit)) {
    throw new Error("Invalid measurement unit");
  }

  await getPrisma().material.create({
    data: {
      businessId: business.id,
      technologyProfileId: optionalFormId(formData, "technologyProfileId"),
      name: formText(formData, "name", 120),
      category: formText(formData, "category", 80),
      brand: optionalFormText(formData, "brand", 100),
      color: optionalFormText(formData, "color", 80),
      unit: unit as MeasurementUnit,
      unitCost: formNumber(formData, "unitCost").toString(),
      reorderPoint: formNumber(formData, "reorderPoint", {
        decimalPlaces: 2,
      }).toString(),
    },
  });
  revalidatePath("/(dashboard)", "layout");
}

export async function addInventoryMovement(formData: FormData) {
  await requireAuthenticatedUser();
  const business = await requirePrimaryBusiness();
  const materialId = formId(formData, "materialId");
  const type = formText(formData, "type", 20);
  if (!Object.values(InventoryMovementType).includes(type as InventoryMovementType)) {
    throw new Error("Invalid movement type");
  }

  const quantity = new Prisma.Decimal(formNumber(formData, "quantity", { positive: true, decimalPlaces: 3 }).toString());
  const signedQuantity = ["CONSUMPTION", "WASTE"].includes(type)
    ? quantity.negated()
    : quantity;
  await withBusinessTransaction(business.id, async tx => {
    const material = await tx.material.findFirst({
      where: { id: materialId, businessId: business.id },
      select: { id: true },
    });
    if (!material) throw new Error("Material not found");
    if (signedQuantity.isNegative()) {
      const stock = await tx.inventoryMovement.aggregate({ where: { materialId }, _sum: { quantityDelta: true } });
      if (new Prisma.Decimal(stock._sum.quantityDelta ?? 0).plus(signedQuantity).isNegative()) {
        throw new Error("No hay material suficiente para registrar la salida.");
      }
    }

    await tx.inventoryMovement.create({
      data: {
        materialId,
        type: type as InventoryMovementType,
        quantityDelta: signedQuantity.toString(),
        unitCost:
          type === "PURCHASE" ? formNumber(formData, "unitCost").toString() : null,
        note: optionalFormText(formData, "note"),
      },
    });
  });
  revalidatePath("/(dashboard)", "layout");
}
