"use server";

import { revalidatePath } from "next/cache";
import { withBusinessTransaction } from "@/db/business-transaction";
import { requireAdministrator } from "@/lib/auth/require-authenticated-user";
import { assertNotExpired, QuoteWorkflowError } from "@/domain/quotes/workflow";
import { quoteWhatsAppUrl } from "@/domain/quotes/whatsapp";
import { createQuoteShareLink } from "@/lib/quotes/share-tokens";

export type QuoteShareResult = { error: string } | { whatsappUrl: string; expiresAt: string };

function validateId(id: string) {
  if (typeof id !== "string" || !/^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i.test(id)) {
    throw new QuoteWorkflowError("Cotización no encontrada.");
  }
}

export async function prepareQuoteWhatsApp(quoteId: string): Promise<QuoteShareResult> {
  const admin = await requireAdministrator();
  try {
    validateId(quoteId);
    const result = await withBusinessTransaction(admin.businessId, async tx => {
      const quote = await tx.quote.findFirst({ where: { id: quoteId, businessId: admin.businessId, issuedPdf: { not: null } }, select: {
        id: true, issuedAt: true, status: true, validUntil: true, contactPhone: true, contactName: true,
        supersededAt: true,
        business: { select: { name: true, timezone: true } },
      } });
      if (!quote) throw new QuoteWorkflowError("No hay un PDF definitivo disponible para esta cotización.");
      if (!quote.issuedAt) throw new QuoteWorkflowError("Genera el PDF definitivo antes de compartir la cotización.");
      if (quote.supersededAt) throw new QuoteWorkflowError("Esta versión fue reemplazada. Comparte la versión vigente de la cotización.");
      if (quote.status === "REJECTED" || quote.status === "EXPIRED") throw new QuoteWorkflowError("Esta cotización está cerrada. Prepara una nueva propuesta.");
      assertNotExpired(quote.validUntil, new Date(), quote.business.timezone);
      const link = createQuoteShareLink();
      const whatsappUrl = quoteWhatsAppUrl(quote.contactPhone, quote.contactName, quote.business.name, link.url);
      await tx.quoteShareLink.create({ data: { quoteId, tokenHash: link.tokenHash, expiresAt: link.expiresAt } });
      await tx.quote.update({ where: { id: quoteId }, data: { activity: { create: { label: "Liga al PDF preparada para WhatsApp · envío pendiente de confirmación" } } } });
      return { whatsappUrl, expiresAt: link.expiresAt.toISOString() };
    });
    revalidatePath(`/cotizaciones/${quoteId}`);
    return result;
  } catch (error) {
    if (error instanceof QuoteWorkflowError) return { error: error.message };
    console.error("Quote sharing failed");
    return { error: "No se pudo preparar la liga. Revisa la configuración de NEXUS_APP_URL e inténtalo nuevamente." };
  }
}

export async function revokeQuoteShareLinks(quoteId: string): Promise<{ error?: string }> {
  const admin = await requireAdministrator();
  try {
    validateId(quoteId);
    await withBusinessTransaction(admin.businessId, async tx => {
      const quote = await tx.quote.findFirst({ where: { id: quoteId, businessId: admin.businessId }, select: { id: true } });
      if (!quote) throw new QuoteWorkflowError("Cotización no encontrada.");
      await tx.quoteShareLink.deleteMany({ where: { quoteId } });
      await tx.quote.update({ where: { id: quoteId }, data: { activity: { create: { label: "Ligas de acceso del cliente revocadas" } } } });
    });
    revalidatePath(`/cotizaciones/${quoteId}`);
    return {};
  } catch (error) {
    if (error instanceof QuoteWorkflowError) return { error: error.message };
    console.error("Quote link revocation failed");
    return { error: "No se pudieron revocar las ligas. Inténtalo nuevamente." };
  }
}
