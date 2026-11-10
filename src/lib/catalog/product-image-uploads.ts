import "server-only";

import { getPrisma } from "@/db/client";
import { withBusinessTransaction } from "@/db/business-transaction";
import type { Prisma, ProductImageUpload } from "@/generated/prisma/client";
import {
  MAX_PRODUCT_IMAGES, MAX_PRODUCT_IMAGE_BYTES, PRODUCT_IMAGE_BUCKET,
  PRODUCT_IMAGE_STAGING_BUCKET, PRODUCT_UPLOAD_LIFETIME_MS,
  productImageExtension, validateImageDescriptors, type ImageDescriptor,
} from "@/domain/catalog/image-upload";
import { createAdminClient } from "@/lib/supabase/admin";

type Actor = { id: string; businessId: string };
export class ProductImageUploadError extends Error {}
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function validateUploadIds(values: FormDataEntryValue[]) {
  if (values.length > MAX_PRODUCT_IMAGES || values.some(value => typeof value !== "string" || !uuid.test(value))) {
    throw new ProductImageUploadError("Las referencias de imágenes no son válidas.");
  }
  const ids = values.map(value => String(value).toLowerCase());
  if (new Set(ids).size !== ids.length) throw new ProductImageUploadError("Una imagen no puede adjuntarse dos veces.");
  return ids;
}

async function checkActor(tx: Prisma.TransactionClient, actor: Actor) {
  if (!await tx.userProfile.findFirst({ where: { id: actor.id, businessId: actor.businessId, role: "ADMIN", status: "ACTIVE" } })) {
    throw new ProductImageUploadError("Tu cuenta ya no tiene acceso.");
  }
}

function checkUpload(upload: ProductImageUpload | null, actor: Actor): asserts upload is ProductImageUpload {
  if (!upload || upload.userId !== actor.id || upload.businessId !== actor.businessId || upload.expiresAt <= new Date()) {
    throw new ProductImageUploadError("La subida no existe o expiró. Selecciona las imágenes nuevamente.");
  }
}

export function publishedImagePath(upload: Pick<ProductImageUpload, "businessId" | "id" | "mimeType">) {
  const extension = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" }[upload.mimeType];
  if (!extension) throw new ProductImageUploadError("Formato de imagen no válido.");
  return `${upload.businessId}/${upload.id}/image.${extension}`;
}

// Wait beyond every token's possible two-hour lifetime, including signing retries.
// Failed removals retain their rows so the next preparation can retry cleanup.
export async function cleanupExpiredImageUploads(actor: Actor) {
  const prisma = getPrisma();
  const expired = await prisma.productImageUpload.findMany({
    where: { businessId: actor.businessId, userId: actor.id, expiresAt: { lt: new Date(Date.now() - 3 * 60 * 60 * 1000) } },
    orderBy: { expiresAt: "asc" }, take: 20,
  });
  if (!expired.length) return;
  const publicPaths = expired.map(publishedImagePath);
  const linked = await prisma.productImage.findMany({ where: { storagePath: { in: publicPaths } }, select: { storagePath: true } });
  const linkedPaths = new Set(linked.map(image => image.storagePath));
  const storage = createAdminClient().storage;
  const { error: stagingError } = await storage.from(PRODUCT_IMAGE_STAGING_BUCKET).remove(expired.map(upload => upload.stagingPath));
  const orphaned = publicPaths.filter(path => !linkedPaths.has(path));
  const publicError = orphaned.length ? (await storage.from(PRODUCT_IMAGE_BUCKET).remove(orphaned)).error : null;
  if (!stagingError && !publicError) {
    await prisma.productImageUpload.deleteMany({ where: { id: { in: expired.map(upload => upload.id) } } });
  }
}

export async function prepareImageUploads(actor: Actor, productId: string | null, images: ImageDescriptor[], batchId: string) {
  validateImageDescriptors(images);
  if (!uuid.test(batchId) || (productId !== null && !uuid.test(productId))) throw new ProductImageUploadError("La solicitud no es válida.");
  await cleanupExpiredImageUploads(actor);
  const uploads = await withBusinessTransaction(actor.businessId, async tx => {
    await checkActor(tx, actor);
    if (productId) {
      const product = await tx.product.findFirst({ where: { id: productId, businessId: actor.businessId, isActive: true }, include: { _count: { select: { images: true } } } });
      if (!product || product._count.images + images.length > MAX_PRODUCT_IMAGES) throw new ProductImageUploadError("El producto no está disponible o supera cinco imágenes.");
    }
    const previous = await tx.productImageUpload.findMany({ where: { batchId }, orderBy: { position: "asc" } });
    if (previous.length) {
      if (previous.length !== images.length) throw new ProductImageUploadError("La selección de imágenes cambió.");
      previous.forEach((upload, index) => {
        checkUpload(upload, actor);
        if (upload.productId !== productId || upload.expectedBytes !== images[index].size || upload.mimeType !== images[index].type) {
          throw new ProductImageUploadError("La selección de imágenes cambió.");
        }
      });
      return previous;
    }
    const outstanding = await tx.productImageUpload.count({ where: { userId: actor.id, businessId: actor.businessId, consumedAt: null, expiresAt: { gt: new Date() } } });
    if (outstanding + images.length > 10) throw new ProductImageUploadError("Tienes demasiadas subidas pendientes. Reintenta las existentes o espera a que expiren.");
    const created: ProductImageUpload[] = [];
    for (const [position, image] of images.entries()) {
      const id = crypto.randomUUID();
      created.push(await tx.productImageUpload.create({ data: {
        id, batchId, position, businessId: actor.businessId, userId: actor.id, productId,
        expectedBytes: image.size, mimeType: image.type,
        stagingPath: `${actor.businessId}/${actor.id}/${id}.upload`,
        expiresAt: new Date(Date.now() + PRODUCT_UPLOAD_LIFETIME_MS),
      } }));
    }
    return created;
  });
  const bucket = createAdminClient().storage.from(PRODUCT_IMAGE_STAGING_BUCKET);
  const tickets = [];
  for (const upload of uploads) {
    const { data, error } = await bucket.createSignedUploadUrl(upload.stagingPath, { upsert: false });
    if (error || !data) throw new ProductImageUploadError("No se pudo preparar la subida. Reintenta sin cambiar la selección.");
    tickets.push({ id: upload.id, path: upload.stagingPath, token: data.token, expiresAt: upload.expiresAt.toISOString() });
  }
  return tickets;
}

export async function finalizeImageUpload(actor: Actor, id: string) {
  if (!uuid.test(id)) throw new ProductImageUploadError("La referencia de imagen no es válida.");
  const upload = await withBusinessTransaction(actor.businessId, async tx => {
    await checkActor(tx, actor);
    const found = await tx.productImageUpload.findUnique({ where: { id } });
    checkUpload(found, actor);
    return found;
  });
  if (upload.validatedAt) return;
  const storage = createAdminClient().storage;
  const { data, error } = await storage.from(PRODUCT_IMAGE_STAGING_BUCKET).download(upload.stagingPath);
  if (error || !data) throw new ProductImageUploadError("La imagen aún no se recibió. Intenta subirla nuevamente.");
  if (data.size !== upload.expectedBytes || data.size > MAX_PRODUCT_IMAGE_BYTES || data.size <= 0) {
    throw new ProductImageUploadError("El tamaño real de la imagen no es válido.");
  }
  const bytes = new Uint8Array(await data.arrayBuffer());
  if (!productImageExtension(bytes, upload.mimeType)) throw new ProductImageUploadError("El archivo no contiene una imagen JPG, PNG o WebP válida.");
  // Publish the bytes just validated, never move a potentially replaced object.
  // Deterministic paths make concurrent/repeated finalization safe.
  const { error: publishError } = await storage.from(PRODUCT_IMAGE_BUCKET).upload(publishedImagePath(upload), bytes, {
    contentType: upload.mimeType, cacheControl: "3600", upsert: true,
  });
  if (publishError) throw new ProductImageUploadError("No se pudo validar la imagen. Intenta nuevamente.");
  await withBusinessTransaction(actor.businessId, async tx => {
    await checkActor(tx, actor);
    const current = await tx.productImageUpload.findUnique({ where: { id } });
    checkUpload(current, actor);
    await tx.productImageUpload.update({ where: { id }, data: { validatedAt: current.validatedAt ?? new Date() } });
  });
}

export async function readyImageUploads(tx: Prisma.TransactionClient, actor: Actor, ids: string[]) {
  await checkActor(tx, actor);
  const uploads = await tx.productImageUpload.findMany({ where: { id: { in: ids } } });
  if (uploads.length !== ids.length) throw new ProductImageUploadError("No se encontraron todas las imágenes.");
  return ids.map(id => {
    const upload = uploads.find(candidate => candidate.id === id)!;
    checkUpload(upload, actor);
    if (!upload.validatedAt) throw new ProductImageUploadError("Espera a que termine la validación de las imágenes.");
    return upload;
  });
}

export async function attachImageUploads(tx: Prisma.TransactionClient, product: { id: string; name: string }, uploads: ProductImageUpload[]) {
  const existing = await tx.productImage.findMany({ where: { productId: product.id }, orderBy: { position: "asc" } });
  const pending = uploads.filter(upload => !upload.consumedAt);
  if (existing.length + pending.length > MAX_PRODUCT_IMAGES) throw new ProductImageUploadError("Cada producto puede tener hasta cinco imágenes.");
  const bucket = createAdminClient().storage.from(PRODUCT_IMAGE_BUCKET);
  let position = existing.reduce((max, image) => Math.max(max, image.position + 1), 0);
  for (const upload of uploads) {
    if (upload.productId && upload.productId !== product.id) throw new ProductImageUploadError("La imagen pertenece a otro producto.");
    if (upload.consumedAt) {
      if (!existing.some(image => image.id === upload.id)) throw new ProductImageUploadError("La imagen ya fue utilizada o eliminada.");
      continue;
    }
    const storagePath = publishedImagePath(upload);
    const { data } = bucket.getPublicUrl(storagePath);
    await tx.productImage.create({ data: { id: upload.id, productId: product.id, storagePath, publicUrl: data.publicUrl, altText: product.name, position: position++ } });
    await tx.productImageUpload.update({ where: { id: upload.id }, data: { productId: product.id, consumedAt: new Date() } });
  }
  return existing.length + pending.length;
}
