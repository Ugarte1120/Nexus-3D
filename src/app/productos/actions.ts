"use server";

import { revalidatePath } from "next/cache";
import { getPrisma } from "@/db/client";
import { withBusinessTransaction } from "@/db/business-transaction";
import { allowQuoteSubmission } from "@/lib/security/quote-rate-limit";
import { formId, formNumber, formText, optionalFormText } from "@/domain/operations/form-values";
import { parseRequestItems } from "@/domain/quotes/request-items";

export type QuoteRequestFormState = {
  status?: "error" | "success";
  message?: string;
  requestId?: string;
};

export async function submitQuoteRequest(
  _previousState: QuoteRequestFormState,
  formData: FormData,
): Promise<QuoteRequestFormState> {
  try {
    if (optionalFormText(formData, "website", 200)) {
      return { status: "success", message: "Recibimos tu solicitud." };
    }
    let items;
    try {
      const raw = formData.get("items");
      items = parseRequestItems(raw === null ? [{ productId: formId(formData, "productId"), quantity: formNumber(formData, "quantity", { integer: true, positive: true }) }] : JSON.parse(String(raw)));
    } catch (error) {
      return { status: "error", message: error instanceof SyntaxError ? "La lista de cotización no es válida." : (error as Error).message };
    }
    const name = formText(formData, "name", 140);
    const email = optionalFormText(formData, "email", 200)?.toLowerCase() ?? null;
    const phone = optionalFormText(formData, "phone", 40);
    if (!phone) {
      return { status: "error", message: "Ingresa tu número telefónico para poder contactarte." };
    }
    if (email && !/^\S+@\S+\.\S+$/.test(email)) {
      return { status: "error", message: "Ingresa un correo válido." };
    }
    if (phone && phone.replace(/\D/g, "").length < 6) {
      return { status: "error", message: "Ingresa un teléfono válido." };
    }
    const message = optionalFormText(formData, "message", 2000);
    if (!await allowQuoteSubmission(email, phone)) {
      return { status: "error", message: "Recibimos demasiadas solicitudes. Espera unos minutos antes de intentar nuevamente." };
    }
    const prisma = getPrisma();
    const product = await prisma.product.findFirst({
      where: { id: items[0].productId, isPublished: true, isActive: true },
      select: { id: true, businessId: true, slug: true },
    });
    if (!product) return { status: "error", message: "Este producto ya no está disponible." };

    const accepted = await withBusinessTransaction(product.businessId, async tx => {
      const available = await tx.product.findMany({ where: { id: { in: items.map(item => item.productId) }, businessId: product.businessId, isPublished: true, isActive: true }, select: { id: true } });
      if (available.length !== items.length) return false;
      const recentDuplicate = await tx.quoteRequest.findFirst({
        where: {
          businessId: product.businessId, name, email, phone, message,
          items: { every: { productId: { in: items.map(item => item.productId) } } },
          AND: items.map(item => ({ items: { some: item } })),
          createdAt: { gte: new Date(Date.now() - 5 * 60 * 1000) },
        },
        select: { id: true },
      });
      if (!recentDuplicate) {
        return await tx.quoteRequest.create({
          data: { businessId: product.businessId, name, email, phone, message, items: { create: items.map((item, position) => ({ ...item, position })) } },
        });
      }
      return recentDuplicate;
    });
    if (!accepted) return { status: "error", message: "Uno de los productos ya no está disponible. Revisa tu lista o vuelve al catálogo." };
    revalidatePath("/cotizaciones");
    return { status: "success", requestId: accepted.id, message: "Recibimos tu solicitud. Te contactaremos para confirmar detalles y precio final." };
  } catch (error) {
    console.error("Unable to submit quote request", error);
    return { status: "error", message: "No pudimos enviar la solicitud. Intenta nuevamente." };
  }
}
