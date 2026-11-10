"use server";

import { requireAdministrator } from "@/lib/auth/require-authenticated-user";
import { prepareImageUploads, finalizeImageUpload, ProductImageUploadError } from "@/lib/catalog/product-image-uploads";
import type { ImageDescriptor, PrepareImageUploadsResult } from "@/domain/catalog/image-upload";

export async function prepareProductImageUploads(productId: string | null, images: ImageDescriptor[], batchId: string): Promise<PrepareImageUploadsResult> {
  const actor = await requireAdministrator();
  try {
    return { status: "success", uploads: await prepareImageUploads(actor, productId, images, batchId) };
  } catch (error) {
    // Do not log SDK errors, which may carry signed upload tokens.
    return { status: "error", message: error instanceof ProductImageUploadError ? error.message : "No se pudo preparar la subida. Verifica los archivos e intenta nuevamente." };
  }
}

export async function finalizeProductImageUpload(id: string): Promise<{ status: "success" } | { status: "error"; message: string }> {
  const actor = await requireAdministrator();
  try {
    await finalizeImageUpload(actor, id);
    return { status: "success" };
  } catch (error) {
    return { status: "error", message: error instanceof ProductImageUploadError ? error.message : "No se pudo validar la imagen. Intenta nuevamente." };
  }
}
