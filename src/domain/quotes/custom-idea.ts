export const MAX_IDEA_IMAGES = 3;
export const MAX_IDEA_IMAGE_BYTES = 2 * 1024 * 1024;
export const IDEA_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

export class IdeaValidationError extends Error {}

export function validateIdeaImages(images: { size: number; type: string }[]) {
  if (images.length > MAX_IDEA_IMAGES || images.some(file => !IDEA_IMAGE_TYPES.includes(file.type) || file.size <= 0) || images.reduce((sum, file) => sum + file.size, 0) > MAX_IDEA_IMAGE_BYTES) {
    throw new IdeaValidationError("Agrega hasta 3 imágenes JPG, PNG o WebP, con un máximo de 2 MB en total.");
  }
}

export function parseCustomIdea(data: FormData) {
  function text(key: string, label: string, max: number, required = true) {
    const raw = data.get(key);
    const value = typeof raw === "string" ? raw.trim() : "";
    if ((required && !value) || value.length > max) throw new IdeaValidationError(`Revisa el campo ${label}.`);
    return value;
  }
  const id = text("submissionId", "solicitud", 36);
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) throw new IdeaValidationError("Abre el formulario nuevamente e inténtalo otra vez.");
  const name = text("name", "nombre", 140);
  const phone = text("phone", "teléfono", 40);
  if (phone.replace(/\D/g, "").length < 6) throw new IdeaValidationError("Ingresa un teléfono válido.");
  const email = text("email", "correo", 200, false).toLowerCase() || null;
  if (email && !/^\S+@\S+\.\S+$/.test(email)) throw new IdeaValidationError("Ingresa un correo válido.");
  const message = text("message", "descripción de tu idea", 2000);
  const ideaQuantity = Number(text("quantity", "cantidad", 10));
  if (!Number.isSafeInteger(ideaQuantity) || ideaQuantity < 1 || ideaQuantity > 1000000) throw new IdeaValidationError("Ingresa una cantidad entre 1 y 1000000.");
  const rawFiles = data.getAll("references");
  if (rawFiles.some(file => typeof file === "string")) throw new IdeaValidationError("Las referencias deben ser imágenes.");
  const files = (rawFiles as File[]).filter(file => file.size > 0 || file.name);
  validateIdeaImages(files);
  return { id: id.toLowerCase(), name, phone, email, message, ideaQuantity, files };
}
