import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ stateIndex: 0, actionIndex: 0, dirty: false, notesDirty: false, pending: false, revision: undefined as number | undefined }));
vi.mock("../actions", () => ({ submitQuoteAction: vi.fn() }));
vi.mock("../sharing-actions", () => ({ prepareQuoteWhatsApp: vi.fn() }));
vi.mock("react", async original => ({
  ...await original<typeof import("react")>(),
  useState: (initial: unknown) => {
    const index = mocks.stateIndex++;
    return [index === 4 ? mocks.dirty : index === 5 ? mocks.notesDirty : initial, vi.fn()];
  },
  useActionState: () => {
    const first = mocks.actionIndex++ === 0;
    return [first ? { revision: mocks.revision } : {}, vi.fn(), first && mocks.pending];
  },
}));
import { QuoteWorkspace, type QuoteEditorData } from "./quote-workspace";

const quote: QuoteEditorData = {
  id: "quote", status: "DRAFT", revision: 1, updatedAt: "2026-11-13", currency: "MXN",
  contactName: "Ana", contactEmail: "ana@example.com", contactPhone: "525512345678", validUntil: "",
  notes: "Acabado mate", internalNotes: "", deliveryTerms: "5 días", paymentTerms: "Anticipo",
  customerId: null, customerName: null, orderId: null, issued: false, versionNumber: 1,
  adjustmentReason: "", previousVersionId: null, supersededAt: null, familyHasOrder: false, nextVersionId: null,
  items: [{ id: "item", description: "Figura", quantity: 1, unitPrice: "100", imageUrl: null }],
};
function render(patch: Partial<QuoteEditorData> = {}) {
  mocks.stateIndex = 0; mocks.actionIndex = 0;
  return renderToStaticMarkup(createElement(QuoteWorkspace, { quote: { ...quote, ...patch }, customers: [] }));
}
beforeEach(() => { mocks.dirty = false; mocks.notesDirty = false; mocks.pending = false; mocks.revision = undefined; });

describe("guided quote workspace", () => {
  it("places the next action before editing shortcuts without changing issuance confirmation", () => {
    const html = render();
    expect(html.indexOf('aria-label="Siguiente paso"')).toBeLessThan(html.indexOf("Editar productos"));
    expect(html).toContain('name="intent" value="issue"');
    expect(html).toContain("Revisa la propuesta antes de generar el documento que compartirás con el cliente.");
  });
  it("explains unsaved proposal blocks next to issuance, PDF and internal notes", () => {
    mocks.dirty = true;
    const html = render();
    expect(html).toContain("Guarda los cambios de la propuesta antes de continuar.");
    expect(html).toContain("Guarda primero los cambios de la propuesta para poder guardar las notas internas.");
    expect(html).toContain('aria-describedby="');
  });
  it("distinguishes a stale revision from unsaved edits", () => {
    mocks.revision = 0; mocks.dirty = true;
    const html = render();
    expect(html).toContain("La cotización cambió en otra sesión. Recarga el detalle antes de continuar.");
    expect(html).toContain("Recarga el detalle antes de guardar.");
  });
  it("explains missing public adjustment reasons", () => {
    expect(render({ previousVersionId: "previous", versionNumber: 2 })).toContain("Completa y guarda el motivo del ajuste en «Productos» antes de emitir esta versión.");
  });
  it("explains pending save and the disabled no-change save button", () => {
    expect(render()).toContain("No hay cambios por guardar.");
    mocks.pending = true;
    expect(render()).toContain("Espera a que termine el guardado.");
  });
  it("explains unsaved internal-note blocks on recotization", () => {
    mocks.notesDirty = true;
    expect(render({ status: "SENT", issued: true })).toContain("Guarda las notas internas antes de recotizar.");
  });
  it("links directly to the associated order and never substitutes the whole order list", () => {
    const html = render({ status: "ACCEPTED", issued: true, orderId: "associated", familyHasOrder: true });
    expect(html).toContain('href="/pedidos/associated"');
    expect(html).toContain("Abrir pedido asociado");
    expect(html).not.toContain('href="/pedidos"');
    expect(html).not.toContain('name="intent" value="order"');
  });
  it("keeps acceptance confirmation and manual-customer form association", () => {
    const html = render({ status: "SENT", issued: true });
    expect(html).toContain("Continúa solo si el cliente ya confirmó que acepta los productos, precios y condiciones de esta cotización.");
    expect(html).toContain('name="customerId" form="');
    expect(html).toContain('name="status" value="ACCEPTED"');
  });
  it("does not turn a rejected or replaced quote into an actionable next step", () => {
    const rejected = render({ status: "REJECTED", issued: true });
    expect(rejected).toContain("Cotización rechazada");
    expect(rejected).not.toContain('name="status" value="ACCEPTED"');
    const replaced = render({ status: "SENT", issued: true, supersededAt: "2026-11-13", nextVersionId: "next" });
    expect(replaced).toContain('href="/cotizaciones/next"');
    expect(replaced).not.toContain('name="status" value="ACCEPTED"');
  });
});
