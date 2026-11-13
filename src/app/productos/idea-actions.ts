"use server";

import { revalidatePath } from "next/cache";
import { getPrimaryBusiness } from "@/db/primary-business";
import { withBusinessTransaction } from "@/db/business-transaction";
import { IdeaValidationError, parseCustomIdea } from "@/domain/quotes/custom-idea";
import { allowQuoteSubmission } from "@/lib/security/quote-rate-limit";
import { createAdminClient } from "@/lib/supabase/admin";
import { IDEA_REFERENCE_BUCKET, normalizeIdeaReference } from "@/lib/quotes/idea-references";
import type { QuoteRequestFormState } from "./actions";

export async function submitCustomIdea(_previous: QuoteRequestFormState, data: FormData): Promise<QuoteRequestFormState> {
  const uploaded: string[] = [];
  let persisted = false;
  try {
    if (data.get("website")) return { status: "success", message: "Recibimos tu idea." };
    const { files, ...idea } = parseCustomIdea(data);
    if (!await allowQuoteSubmission(idea.email, idea.phone)) return { status: "error", message: "Recibimos demasiadas solicitudes. Espera unos minutos antes de intentar nuevamente." };
    const business = await getPrimaryBusiness();
    if (!business) return { status: "error", message: "No podemos recibir solicitudes en este momento. Intenta más tarde." };
    // Decode before acquiring the business lock; no storage writes for invalid images.
    const images: Buffer[] = [];
    for (const file of files) images.push(await normalizeIdeaReference(file));
    await withBusinessTransaction(business.id, async tx => {
      const existing = await tx.quoteRequest.findUnique({ where: { id: idea.id } });
      if (existing) {
        if (existing.businessId !== business.id || existing.phone !== idea.phone || existing.name !== idea.name || existing.email !== idea.email || existing.message !== idea.message || existing.ideaQuantity !== idea.ideaQuantity) throw new IdeaValidationError("Esta solicitud ya fue enviada. Abre un formulario nuevo para compartir otra idea.");
        return;
      }
      if (images.length) {
        const bucket = createAdminClient().storage.from(IDEA_REFERENCE_BUCKET);
        for (const image of images) {
          const path = `${business.id}/${idea.id}/${crypto.randomUUID()}.webp`;
          // Include attempted writes in cleanup if storage returns an ambiguous error.
          uploaded.push(path);
          const { error } = await bucket.upload(path, image, { contentType: "image/webp", upsert: false });
          if (error) throw new Error("Reference upload failed");
        }
      }
      await tx.quoteRequest.create({ data: { ...idea, businessId: business.id, references: { create: uploaded.map((storagePath, position) => ({ storagePath, position })) } } });
    });
    persisted = true;
    revalidatePath("/cotizaciones");
    return { status: "success", requestId: idea.id, message: "Recibimos tu idea. Te contactaremos para revisar las referencias y preparar tu cotización." };
  } catch (error) {
    if (!persisted && uploaded.length) {
      try {
        const { error: cleanupError } = await createAdminClient().storage.from(IDEA_REFERENCE_BUCKET).remove(uploaded);
        if (cleanupError) console.error("Unable to clean idea references", cleanupError);
      } catch (cleanupError) { console.error("Unable to clean idea references", cleanupError); }
    }
    if (error instanceof IdeaValidationError) return { status: "error", message: error.message };
    console.error("Unable to submit custom idea", error);
    return { status: "error", message: "No pudimos enviar tu idea. Tus datos siguen aquí; inténtalo nuevamente." };
  }
}
