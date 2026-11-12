import { MAX_PRODUCT_IMAGES, MAX_PRODUCT_IMAGE_BYTES } from "./image-upload";

export function appendProductImages(current: File[], incoming: File[], existingCount: number) {
  if (!incoming.length) return { files: current, error: "" };
  const available = Math.max(0, MAX_PRODUCT_IMAGES - existingCount - current.length);
  if (incoming.length > available) {
    return { files: current, error: `Puedes agregar hasta ${available} ${available === 1 ? "imagen adicional" : "imágenes adicionales"}.` };
  }
  if (incoming.some(file => !["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size <= 0 || file.size > MAX_PRODUCT_IMAGE_BYTES)) {
    return { files: current, error: "Las imágenes deben ser JPG, PNG o WebP y pesar máximo 5 MB." };
  }
  return { files: [...current, ...incoming], error: "" };
}
