export const MAX_PRODUCT_IMAGE_BYTES = 5 * 1024 * 1024;
export const MAX_PRODUCT_IMAGES = 5;
export const PRODUCT_IMAGE_STAGING_BUCKET = "product-image-staging";
export const PRODUCT_IMAGE_BUCKET = "product-images";
export const PRODUCT_UPLOAD_LIFETIME_MS = 2 * 60 * 60 * 1000;

export type ImageDescriptor = { size: number; type: string };
export type ImageUploadTicket = { id: string; path: string; token: string; expiresAt: string };
export type PrepareImageUploadsResult =
  | { status: "success"; uploads: ImageUploadTicket[] }
  | { status: "error"; message: string };

export function validateImageDescriptors(images: ImageDescriptor[]) {
  if (!Array.isArray(images) || !images.length || images.length > MAX_PRODUCT_IMAGES || images.some(image =>
    !image || !Number.isSafeInteger(image.size) || image.size <= 0 || image.size > MAX_PRODUCT_IMAGE_BYTES ||
    !["image/jpeg", "image/png", "image/webp"].includes(image.type),
  )) throw new Error("Selecciona hasta cinco imágenes JPG, PNG o WebP de máximo 5 MB cada una.");
}

export function productImageExtension(bytes: Uint8Array, mime: string): string | null {
  if (!bytes.length || bytes.length > MAX_PRODUCT_IMAGE_BYTES) return null;
  if (mime === "image/jpeg" && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "jpg";
  if (mime === "image/png" && [137, 80, 78, 71, 13, 10, 26, 10].every((value, i) => bytes[i] === value)) return "png";
  const ascii = (start: number, end: number) => String.fromCharCode(...bytes.slice(start, end));
  if (mime === "image/webp" && bytes.length >= 12 && ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "webp";
  return null;
}
