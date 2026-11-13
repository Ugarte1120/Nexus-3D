import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("../actions", () => ({ submitQuoteAction: vi.fn() }));
vi.mock("../sharing-actions", () => ({ prepareQuoteWhatsApp: vi.fn(), revokeQuoteShareLinks: vi.fn() }));

import { QuoteWorkspace, type QuoteEditorData } from "./quote-workspace";
import { QuoteInbox } from "./quote-inbox";
import { NewQuote } from "./new-quote";
import { PdfActions } from "./pdf-actions";

const quote: QuoteEditorData = {
  id: "12345678-1234-1234-1234-123456789012", status: "DRAFT", revision: 1, updatedAt: "2026-11-11", currency: "MXN",
  contactName: "Cliente de prueba", contactEmail: "cliente@example.com", contactPhone: "525512345678", validUntil: "",
  notes: "Acabado mate", internalNotes: "Solo equipo", deliveryTerms: "5 días", paymentTerms: "50% anticipo",
  customerId: null, customerName: null, orderId: null, issued: false,
  versionNumber: 1, adjustmentReason: "", previousVersionId: null, supersededAt: null, familyHasOrder: false, nextVersionId: null,
  items: [{ id: "item", description: "Producto personalizado", quantity: 2, unitPrice: "100", imageUrl: null }],
};
const workspace = (overrides: Partial<QuoteEditorData> = {}) => renderToStaticMarkup(createElement(QuoteWorkspace, { quote: { ...quote, ...overrides }, customers: [] }));

describe("mobile quotation presentation", () => {
  it("starts on the summary and exposes three section controls", () => {
    const html = workspace();
    expect(html).toContain('aria-label="Secciones de la cotización"');
    expect(html).toMatch(/aria-pressed="true"[^>]*>Resumen/);
    for (const panel of ["summary", "products", "details"]) expect(html).toContain(`-${panel}"`);
    expect(html).toContain("Cliente de prueba");
    expect(html).toContain("Generar PDF definitivo");
    expect(html).toContain("Vigencia de 5 días a partir de la emisión del PDF definitivo.");
    expect(html).not.toContain('name="validUntil"');
  });

  it("retains all commercial fields in the form even when their panels are hidden", () => {
    const html = workspace();
    for (const name of ["contactName", "contactEmail", "contactPhone", "itemId", "description-item", "quantity-item", "price-item", "deliveryTerms", "paymentTerms", "notes"]) expect(html).toContain(`name="${name}"`);
    const formId = html.match(/<form id="([^"]+)"/)?.[1];
    expect(formId).toBeDefined();
    expect(html).toContain(`form="${formId}"`);
    expect(html).toContain("safe-area-inset-bottom");
  });

  it("shows product fields without accordions and exposes distinct section destinations", () => {
    const html = workspace();
    expect(html).not.toContain("<details");
    expect(html).not.toContain("<summary");
    expect(html).not.toContain("Abre un producto");
    expect(html).toContain("Editar productos");
    expect(html).toContain("Editar comentarios para el cliente");
    for (const section of ["products", "comments"]) {
      const id = html.match(new RegExp(`id="([^"]+-${section})"`))?.[1];
      expect(id).toBeDefined();
      expect(html).toContain(`aria-controls="${id}"`);
    }
    expect(html).toContain("Se incluye en el PDF");
    expect(html).toContain("Escribe aquí los comentarios para el cliente");
    expect(html).toMatch(/name="notes"[^>]*rows="6"/);
  });

  it("preserves card navigation without the redundant detail call to action", () => {
    const html = renderToStaticMarkup(createElement(QuoteInbox, { quotes: [{ id: "quote", name: "Client", contact: "", product: "Product", quantity: 1, date: "12/11/2026", imageUrl: null, status: "DRAFT", total: 100 }], requests: [], currency: "MXN" }));
    expect(html).toContain('href="/cotizaciones/quote"');
    expect(html).not.toContain("Ver detalle");
  });

  it("offers adding products with independent quantities when creating internally", () => {
    const html = renderToStaticMarkup(createElement(NewQuote, { customers: [], products: [{ id: "first", name: "First" }, { id: "second", name: "Second" }] }));
    expect(html).toContain("Productos a cotizar");
    expect(html).toContain("Agregar producto");
    expect(html).toContain('name="productId"');
    expect(html).toContain('name="quantity"');
    expect(html).toContain("Hasta 30 productos distintos");
    expect(html).toContain('aria-label="Quitar producto 1" disabled');
    const addButton = [...html.matchAll(/<button\b[^>]*>[\s\S]*?<\/button>/g)].find(match => match[0].includes("Agregar producto"))?.[0];
    expect(addButton).toBeDefined();
    expect(addButton).not.toContain('disabled=""');
  });

  it("disables adding when every catalog product is already selected", () => {
    const html = renderToStaticMarkup(createElement(NewQuote, { customers: [], products: [{ id: "only", name: "Only product" }] }));
    const addButton = [...html.matchAll(/<button\b[^>]*>[\s\S]*?<\/button>/g)].find(match => match[0].includes("Agregar producto"))?.[0];
    expect(addButton).toContain('disabled=""');
  });

  it("renders issued quotes as readable data instead of disabled editing controls", () => {
    const html = workspace({ issued: true, status: "SENT" });
    expect(html).not.toContain('name="contactName"');
    expect(html).not.toContain('name="price-item"');
    expect(html).toContain("Acabado mate");
    expect(html).toContain("50% anticipo");
    expect(html).toContain('name="internalNotes"');
    expect(html).toContain("Aceptada por cliente");
    expect(html).not.toContain("Más opciones");
    expect(html).not.toContain("Acceso y ligas compartidas");
    expect(html).not.toContain("Revocar ligas compartidas");
    expect(html).toContain("Enviar cotización");
    expect(html).toMatch(/class="[^"]*bg-red-50[^"]*text-red-700[^"]*">Rechazada<\/button>/);
    expect(html).toMatch(/class="[^"]*bg-blue-50[^"]*text-blue-700[^"]*">Marcar vencida<\/button>/);
  });

  it("bounds the initial inbox and offers an explicit next batch", () => {
    const quotes = Array.from({ length: 20 }, (_, index) => ({ id: `quote-${index}`, name: `Cliente ${index}`, contact: "", product: "Producto", quantity: 1, date: "11/11/2026", imageUrl: null, status: "DRAFT", total: 100 }));
    const html = renderToStaticMarkup(createElement(QuoteInbox, { quotes, requests: [], currency: "MXN" }));
    expect(html).toContain("12 de 20 resultados");
    expect(html.match(/href="\/cotizaciones\//g)).toHaveLength(12);
    expect(html).toContain("Mostrar más · 8 restantes");
  });

  it("places optional customer association after PDF controls and keeps it attached to acceptance", () => {
    const html = renderToStaticMarkup(createElement(QuoteWorkspace, {
      quote: { ...quote, status: "SENT", issued: true },
      customers: [{ id: "existing-customer", name: "Cliente existente", email: "existing@example.com", phone: null }],
    }));
    expect(html).not.toContain("Vinculación del cliente");
    expect(html.indexOf("Cliente asociado")).toBeGreaterThan(html.indexOf("Documento original conservado."));
    expect(html).toContain("Se detectará automáticamente al aceptar.");
    expect(html).toContain('value="existing-customer"');
    const acceptance = [...html.matchAll(/<form\b([^>]*)>([\s\S]*?)<\/form>/g)].find(match => match[2].includes('value="ACCEPTED"'));
    expect(acceptance).toBeDefined();
    const acceptanceId = acceptance![1].match(/id="([^"]+)"/)?.[1];
    expect(acceptanceId).toBeDefined();
    expect(html).toContain(`name="customerId" form="${acceptanceId}"`);
    expect(acceptance![2]).not.toContain("<select");
  });

  it("does not show manual association before sending or once a customer is linked", () => {
    expect(workspace()).not.toContain("Cliente asociado");
    expect(workspace({ status: "ACCEPTED", issued: true })).not.toContain("Cliente asociado");
    const linked = workspace({ status: "SENT", issued: true, customerId: "customer", customerName: "Cliente existente" });
    expect(linked).not.toContain("Cliente asociado");
    expect(linked).not.toContain('<select name="customerId"');
    expect(linked).toContain("Aceptada por cliente");
  });

  it("keeps new draft and PDF dialogs initially closed and viewport bounded", () => {
    for (const html of [renderToStaticMarkup(createElement(NewQuote, { customers: [], products: [] })), renderToStaticMarkup(createElement(PdfActions, { quoteId: quote.id, disabled: false, issued: false }))]) {
      expect(html).toContain("quote-dialog-layout");
      expect(html.match(/<dialog[^>]*>/)?.[0]).not.toMatch(/\sopen(?:=|\s|>)/);
      expect(html).toContain('aria-label="Cerrar');
    }
  });
  it("offers recotization after sending or acceptance, but not after replacement or order creation", () => {
    for (const status of ["SENT", "ACCEPTED"] as const) expect(workspace({ status, issued: true })).toContain('value="requote"');
    expect(workspace({ status: "SENT", issued: true, supersededAt: "2026-11-12", nextVersionId: "next" })).not.toContain('value="requote"');
    const closed = workspace({ status: "ACCEPTED", issued: true, familyHasOrder: true });
    expect(closed).not.toContain('value="requote"');
    expect(closed).not.toContain('value="order"');
  });
  it("exposes public adjustment reasons and preserves archived PDF access on replaced versions", () => {
    const draft = workspace({ versionNumber: 2, previousVersionId: "previous" });
    expect(draft).toContain('name="adjustmentReason"');
    expect(draft).toContain("Motivo del ajuste (visible para el cliente)");
    const old = workspace({ status: "SENT", issued: true, supersededAt: "2026-11-12", nextVersionId: "next" });
    expect(old).toContain("Reemplazada");
    expect(old).toContain('href="/cotizaciones/next"');
    expect(old).not.toContain("Aceptada por cliente");
    expect(old).not.toContain("Enviar cotización");
    expect(old).toContain("Documento original conservado.");
  });
});
