import "server-only";
import sharp from "sharp";
import { IdeaValidationError } from "@/domain/quotes/custom-idea";

export const IDEA_REFERENCE_BUCKET = "quote-references";

export async function normalizeIdeaReference(file: File) {
  try {
    const image = sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 20000000, failOn: "warning" });
    const metadata = await image.metadata();
    const format = { "image/jpeg": "jpeg", "image/png": "png", "image/webp": "webp" }[file.type];
    if (!format || metadata.format !== format || (metadata.pages ?? 1) > 1) throw new Error("Invalid image");
    // Re-encode instead of storing untrusted originals; strip EXIF/GPS metadata.
    return await image.rotate().resize(1600, 1600, { fit: "inside", withoutEnlargement: true }).webp({ quality: 85 }).toBuffer();
  } catch {
    throw new IdeaValidationError("Una referencia no es una imagen válida. Usa JPG, PNG o WebP sin animación.");
  }
}
