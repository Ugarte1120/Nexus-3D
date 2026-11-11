"use server";

import { revalidatePath } from "next/cache";
import { getPrisma } from "@/db/client";
import { withBusinessTransaction } from "@/db/business-transaction";
import { allowQuoteSubmission } from "@/lib/security/quote-rate-limit";
import { formId, formNumber, formText, optionalFormText } from "@/domain/operations/form-values";

export type QuoteRequestFormState = {
  status?: "error" | "success";
  message?: string;
};

export async function submitQuoteRequest(
  _previousState: QuoteRequestFormState,
  formData: FormData,
): Promise<QuoteRequestFormState> {
  try {
    if (optionalFormText(formData, "website", 200)) {
      return { status: "success", message: "Recibimos tu solicitud." };
    }
    const productId = formId(formData, "productId");
    const name = formText(formData, "name", 140);
    const email = optionalFormText(formData, "email", 200)?.toLowerCase() ?? null;
    const phone = optionalFormText(formData, "phone", 40);
    const quantity = formNumber(formData, "quantity", { integer: true, positive: true });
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
      where: { id: productId, isPublished: true, isActive: true },
      select: { id: true, businessId: true, slug: true },
    });
    if (!product) return { status: "error", message: "Este producto ya no está disponible." };

    await withBusinessTransaction(product.businessId, async tx => {
      const available = await tx.product.findFirst({ where: { id: productId, businessId: product.businessId, isPublished: true, isActive: true } });
      if (!available) throw new Error("Product unavailable");
      const recentDuplicate = await tx.quoteRequest.findFirst({
        where: {
          productId,
          createdAt: { gte: new Date(Date.now() - 5 * 60 * 1000) },
          OR: [...(email ? [{ email }] : []), ...(phone ? [{ phone }] : [])],
        },
        select: { id: true },
      });
      if (!recentDuplicate) {
        await tx.quoteRequest.create({
          data: { businessId: product.businessId, productId, name, email, phone, quantity, message },
        });
      }
    });
    revalidatePath("/cotizaciones");
    return { status: "success", message: "Recibimos tu solicitud. Te contactaremos para confirmar detalles y precio final." };
  } catch (error) {
    console.error("Unable to submit quote request", error);
    return { status: "error", message: "No pudimos enviar la solicitud. Intenta nuevamente." };
  }
}
