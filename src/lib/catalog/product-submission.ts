import type { ImageDescriptor, ImageUploadTicket, PrepareImageUploadsResult } from "@/domain/catalog/image-upload";
import type { ProductFormState } from "@/app/(dashboard)/catalogo/actions";

export type ProductImageBatch = {
  files: File[];
  id?: string;
  uploads?: Array<ImageUploadTicket & { uploaded?: boolean; validated?: boolean }>;
};

type Dependencies = {
  prepare: (productId: string | null, files: ImageDescriptor[], batchId: string) => Promise<PrepareImageUploadsResult>;
  upload: (ticket: ImageUploadTicket, file: File) => Promise<{ error: unknown }>;
  finalize: (id: string) => Promise<{ status: "success" } | { status: "error"; message: string }>;
  save: (previous: ProductFormState, form: FormData) => Promise<ProductFormState>;
  onPublished?: () => void;
};

// This runs in the browser. Files are never arguments to a Server Action.
export async function submitProductWithImages(
  previous: ProductFormState, form: FormData, batch: ProductImageBatch,
  dependencies: Dependencies, progress: (message: string) => void = () => {},
): Promise<ProductFormState> {
  form.delete("images");
  form.delete("imageUploadId");
  const productId = previous.productId ?? (typeof form.get("productId") === "string" ? String(form.get("productId")) : null);
  if (productId) form.set("productId", productId);
  const preserve = (result: ProductFormState) => ({ ...previous, ...result, productId: result.productId ?? productId ?? undefined });
  try {
    if (batch.uploads?.some(upload => new Date(upload.expiresAt).getTime() <= Date.now() + 30_000)) {
      batch.id = undefined;
      batch.uploads = undefined;
    }
    if (batch.files.length && !batch.uploads) {
      progress("Preparando imágenes…");
      batch.id ??= crypto.randomUUID();
      const result = await dependencies.prepare(productId, batch.files.map(file => ({ size: file.size, type: file.type })), batch.id);
      if (result.status === "error") return preserve(result);
      batch.uploads = result.uploads;
    }
    for (const [index, ticket] of (batch.uploads ?? []).entries()) {
      if (!ticket.uploaded) {
        progress(`Subiendo imagen ${index + 1} de ${batch.files.length}…`);
        const { error } = await dependencies.upload(ticket, batch.files[index]);
        if (error) {
          // A lost upload response can be retried as a duplicate. Ask the server
          // to validate actual staged bytes instead of trusting an SDK error code.
          const result = await dependencies.finalize(ticket.id);
          if (result.status === "error") return preserve(result);
          ticket.validated = true;
        }
        ticket.uploaded = true;
      }
      if (!ticket.validated) {
        progress(`Validando imagen ${index + 1} de ${batch.files.length}…`);
        const result = await dependencies.finalize(ticket.id);
        if (result.status === "error") return preserve(result);
        ticket.validated = true;
      }
      form.append("imageUploadId", ticket.id);
    }
    progress("Guardando producto…");
    const result = preserve(await dependencies.save(previous, form));
    if (result.status === "success" && form.get("intent") === "publish") dependencies.onPublished?.();
    return result;
  } catch {
    return preserve({ status: "error", message: "Se interrumpió el guardado. Intenta nuevamente; conservamos las imágenes ya subidas." });
  } finally {
    progress("");
  }
}
