import { readFile } from "node:fs/promises";
import { renderToBuffer } from "@react-pdf/renderer";
import sharp from "sharp";
import { inflateSync } from "node:zlib";
import { describe, expect, it, vi } from "vitest";
import { Prisma } from "@/generated/prisma/client";
import { QuotePdfDocument, type QuotePdfData } from "./pdf-document";
import type { QuoteDetail } from "./queries";
import { prepareQuoteLogo } from "./brand";

const storage = vi.hoisted(() => ({ download: vi.fn() }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => ({ storage: { from: () => ({ download: storage.download }) } }) }));
import { quotePdfData, renderQuotePdf } from "./pdf";

const detail = () => ({
  id: "00000000-0000-4000-8000-000000000001", businessId: "business", contactName: "José Pérez", contactEmail: "client@example.com", contactPhone: "+525512345678",
  business: { name: "Nexus 3D", currencyCode: "MXN", locale: "es-MX", timezone: "America/Mexico_City" }, customer: null,
  validUntil: new Date("2026-11-30T00:00:00Z"), notes: "Acabado mate y personalización", internalNotes: "INTERNAL-SECRET-DO-NOT-EXPORT", originalMessage: "ORIGINAL-REQUEST-NOT-PUBLIC",
  deliveryTerms: "5 días hábiles", paymentTerms: "50% de anticipo",
  items: [{ id: "item", description: "Producto personalizado", quantity: 3, unitPrice: new Prisma.Decimal("125.50"), imagePath: null, product: null }],
} as unknown as QuoteDetail);

function pdfPageStreams(bytes: Buffer) {
  return [...bytes.toString("latin1").matchAll(/stream\n([\s\S]*?)\nendstream/g)].flatMap(match => {
    try {
      const stream = inflateSync(Buffer.from(match[1], "latin1")).toString();
      return stream.includes("BT") ? [stream] : [];
    } catch { return []; }
  });
}

function streamText(stream: string) {
  return [...stream.matchAll(/\[([^\]]*)\] TJ/g)].flatMap(match =>
    [...match[1].matchAll(/<([\da-f]+)>/gi)].map(hex => Buffer.from(hex[1], "hex").toString("latin1")),
  ).join("");
}

describe("professional quotation document", () => {
  it("includes the five-day validity legend and business-calendar expiry in the PDF data", () => {
    const data = quotePdfData(detail(), new Date("2026-11-12T02:00:00Z"), false);
    expect(data.date).toBe("11 de noviembre de 2026");
    expect(data.validUntil).toBe("16 de noviembre de 2026");
    expect(data.validityLegend).toBe("Esta cotización tiene una vigencia de 5 días a partir de su fecha de emisión. Válida hasta el 16 de noviembre de 2026.");
    expect(quotePdfData(detail(), new Date("2026-11-12T02:00:00Z"), true).validUntil).toBe(data.validUntil);
  });
  it("preserves the date of a previously issued quotation", () => {
    const issued = { ...detail(), issuedAt: new Date("2026-11-11T18:00:00Z") };
    const data = quotePdfData(issued, new Date("2026-12-01T18:00:00Z"), false);
    expect(data.date).toBe("11 de noviembre de 2026");
    expect(data.validUntil).toBe("30 de noviembre de 2026");
    expect(data.validityLegend).not.toContain("5 días");
  });
  it("explicitly excludes internal notes and original client message", () => {
    const data = quotePdfData(detail(), new Date("2026-11-11T00:00:00Z"), false);
    expect(data).toMatchObject({ name: "José Pérez", notes: "Acabado mate y personalización", draft: false, businessName: "Nexus 3D", currency: "MXN" });
    expect(JSON.stringify(data)).not.toContain("INTERNAL-SECRET");
    expect(JSON.stringify(data)).not.toContain("ORIGINAL-REQUEST");
    expect(data).not.toHaveProperty("internalNotes");
  });
  it("prints commercial version, public adjustment reason and comments in the actual customer PDF", async () => {
    const quote = { ...detail(), versionNumber: 2, adjustmentReason: "Ajuste acordado por acabado especial" };
    expect(quotePdfData(quote, new Date(), false)).toMatchObject({ versionNumber: 2, adjustmentReason: "Ajuste acordado por acabado especial" });
    const bytes = await renderQuotePdf(quote);
    const text = pdfPageStreams(bytes).map(streamText).join("").replace(/\s+/g, " ");
    expect(text).toContain("Versión 2");
    expect(text).toContain("MOTIVO DEL AJUSTE");
    expect(text).toContain("Ajuste acordado por acabado especial");
    expect(text).toContain("COMENTARIOS PARA EL CLIENTE");
    expect(text).toContain("Acabado mate y personalización");
    expect(text).not.toContain("INTERNAL-SECRET");
    expect(text).not.toContain("ORIGINAL-REQUEST");
  });
  it("renders actual multipage PDFs with embedded logo, photo, terms and pagination", async () => {
    const logo = await prepareQuoteLogo(await readFile(new URL("../../../public/brand/nexus-02-horizontal-dark.png", import.meta.url)));
    const image = await sharp({ create: { width: 100, height: 100, channels: 3, background: "#00a6cf" } }).jpeg().toBuffer();
    const data: QuotePdfData = { ...quotePdfData(detail(), new Date(), false), notes: "Observación profesional con acentos. ".repeat(100), items: Array.from({ length: 15 }, (_, i) => ({ id: String(i), description: "Producto personalizado con acabado y color acordados", quantity: 2, unitPrice: "125.50", image })) };
    const bytes = await renderToBuffer(QuotePdfDocument({ data, logo }));
    expect(bytes.subarray(0, 5).toString()).toBe("%PDF-");
    const raw = bytes.toString("latin1");
    expect(raw).toContain("/Subtype /Image");
    expect(Number(raw.match(/\/Type \/Pages\s+\/Count (\d+)/)?.[1])).toBeGreaterThan(1);
    expect(bytes.length).toBeGreaterThan(10000);
    const pages = pdfPageStreams(bytes);
    const documentText = pages.map(streamText).join("").replace(/\s+/g, " ");
    expect(documentText).toContain("Esta cotización tiene una vigencia de 5 días");
    expect(documentText).toContain("Válida hasta el");
    expect(pages.length).toBeGreaterThan(1);
    for (const [i, page] of pages.entries()) {
      const text = streamText(page);
      expect(text).toContain(`Página ${i + 1} de ${pages.length}`);
      expect(text).toContain("No es un comprobante fiscal");
      expect(text).toContain("Gracias por confiar en nosotros.");
      expect(text).toContain("COT-00000000");
    }
  });
  it("supports a product without a photo rather than failing the PDF", async () => {
    const bytes = await renderQuotePdf(detail());
    expect(bytes.subarray(0, 5).toString()).toBe("%PDF-");
    // Dynamic footer measurement must not push the footer outside the A4 page.
    const content = pdfPageStreams(bytes)[0];
    const translations = [...content.matchAll(/(?:[-\d.]+ ){5}([-\d.]+) cm/g)].map(match => Number(match[1]));
    expect(translations.every(y => y > -842 && y < 842)).toBe(true);
    expect(streamText(content)).toContain("Página 1 de 1");
  });
  it("rejects foreign storage paths before attempting a download", async () => {
    const quote = detail(); quote.items[0].imagePath = "other-business/image.jpg";
    await expect(renderQuotePdf(quote)).rejects.toThrow("no pertenece");
    expect(storage.download).not.toHaveBeenCalled();
  });
  it("converts WebP photos to embedded JPEG images", async () => {
    const photo = await sharp({ create: { width: 120, height: 100, channels: 3, background: "#ffae29" } }).webp().toBuffer();
    storage.download.mockResolvedValue({ data: new Blob([new Uint8Array(photo)]), error: null });
    const quote = detail(); quote.items[0].imagePath = "business/product/photo.webp";
    const bytes = await renderQuotePdf(quote);
    expect(bytes.subarray(0, 5).toString()).toBe("%PDF-");
    expect(storage.download).toHaveBeenCalledWith("business/product/photo.webp");
  });
});
