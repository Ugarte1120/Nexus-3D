import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { renderToBuffer } from "@react-pdf/renderer";
import { createAdminClient } from "@/lib/supabase/admin";
import { PRODUCT_IMAGE_BUCKET, MAX_PRODUCT_IMAGE_BYTES } from "@/domain/catalog/image-upload";
import { QUOTE_VALIDITY_DAYS, quoteValidUntil, QuoteWorkflowError } from "@/domain/quotes/workflow";
import type { QuoteDetail } from "./queries";
import { QuotePdfDocument, type QuotePdfData } from "./pdf-document";
import { prepareQuoteLogo } from "./brand";

export function quotePdfData(quote: QuoteDetail, issuedAt: Date, draft: boolean): Omit<QuotePdfData, "items"> {
  const date = (value: Date, timeZone = "UTC") => new Intl.DateTimeFormat("es-MX", { dateStyle: "long", timeZone }).format(value);
  const defaultValidUntil = quoteValidUntil(quote.issuedAt ?? issuedAt, quote.business.timezone);
  const validUntil = quote.issuedAt ? quote.validUntil : defaultValidUntil;
  const validityLegend = validUntil
    ? `${validUntil.getTime() === defaultValidUntil.getTime() ? `Esta cotización tiene una vigencia de ${QUOTE_VALIDITY_DAYS} días a partir de su fecha de emisión. ` : ""}Válida hasta el ${date(validUntil)}.`
    : null;
  // Explicit allowlist: internal notes and the customer's original request never enter the PDF.
  return {
    id: quote.id, businessName: quote.business.name, currency: quote.business.currencyCode,
    versionNumber: quote.versionNumber, adjustmentReason: quote.adjustmentReason,
    date: date(quote.issuedAt ?? issuedAt, quote.business.timezone), validUntil: validUntil ? date(validUntil) : null, validityLegend,
    name: quote.contactName ?? quote.customer?.name ?? "Sin nombre",
    email: quote.contactEmail, phone: quote.contactPhone, notes: quote.notes,
    deliveryTerms: quote.deliveryTerms, paymentTerms: quote.paymentTerms, draft,
  };
}

async function productPhoto(storagePath: string | null, businessId: string) {
  if (!storagePath) return null;
  // Use only our storage bucket, never fetch a user-controlled URL or filesystem path.
  if (!storagePath.startsWith(`${businessId}/`) || storagePath.includes("..")) {
    throw new QuoteWorkflowError("La imagen del producto no pertenece a este negocio. Guarda nuevamente el borrador.");
  }
  const { data, error } = await createAdminClient().storage.from(PRODUCT_IMAGE_BUCKET).download(storagePath);
  if (error || !data || data.size > MAX_PRODUCT_IMAGE_BYTES) {
    throw new QuoteWorkflowError("No se pudo cargar la foto del producto. Revisa sus imágenes y guarda nuevamente el borrador.");
  }
  try {
    return await sharp(Buffer.from(await data.arrayBuffer()), { limitInputPixels: 40_000_000 })
      .rotate().resize(700, 700, { fit: "inside", withoutEnlargement: true })
      .flatten({ background: "#ffffff" }).jpeg({ quality: 85 }).toBuffer();
  } catch {
    throw new QuoteWorkflowError("La foto del producto no se pudo procesar. Revisa sus imágenes.");
  }
}

export async function renderQuotePdf(quote: QuoteDetail, issuedAt = new Date(), draft = true) {
  const logo = await prepareQuoteLogo(await readFile(path.join(process.cwd(), "public/brand/nexus-02-horizontal-dark.png")));
  const items: QuotePdfData["items"] = [];
  for (const item of quote.items) {
    items.push({ id: item.id, description: item.description, quantity: item.quantity, unitPrice: item.unitPrice.toString(),
      image: await productPhoto(item.imagePath ?? item.product?.images[0]?.storagePath ?? null, quote.businessId) });
  }
  return renderToBuffer(<QuotePdfDocument data={{ ...quotePdfData(quote, issuedAt, draft), items }} logo={logo} />);
}
