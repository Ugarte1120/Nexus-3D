import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("../actions", () => ({ submitQuoteAction: vi.fn() }));
import { ActionForm } from "./action-form";

describe("quotation action confirmation integration", () => {
  it("keeps the status, revision and selected customer in the original form", () => {
    const html = renderToStaticMarkup(createElement(ActionForm, {
      label: "El cliente aceptó", intent: "status", confirm: "Confirma la aceptación.",
      values: { quoteId: "quote", status: "ACCEPTED", revision: "3" },
      confirmationSummary: { reference: "COT-QUOTE", customer: "Client", total: "$200.00", quantity: 2 },
    }, createElement("select", { name: "customerId", defaultValue: "existing" }, createElement("option", { value: "existing" }, "Existing customer"))));
    expect(html).toContain('name="intent" value="status"');
    expect(html).toContain('name="status" value="ACCEPTED"');
    expect(html).toContain('name="revision" value="3"');
    expect(html).toContain('name="customerId"');
    expect(html).toContain('value="existing"');
    expect(html).toContain('aria-haspopup="dialog"');
    expect(html).toContain("Confirmar aceptación");
    expect(html).toContain("COT-QUOTE");
    expect(html.indexOf("</form>")).toBeLessThan(html.indexOf("<dialog"));
  });
  it("uses the issuance variant for the internal final-PDF confirmation", () => {
    const html = renderToStaticMarkup(createElement(ActionForm, { label: "Generar PDF", intent: "issue", confirm: "Revisa la propuesta.", values: { quoteId: "quote" } }));
    expect(html).toContain("Lista para compartir");
    expect(html).toContain("Generar PDF definitivo");
  });
  it("does not introduce a dialog for actions without confirmation", () => {
    const html = renderToStaticMarkup(createElement(ActionForm, { label: "Guardar", intent: "save", values: {} }));
    expect(html).not.toContain("<dialog");
    expect(html).not.toContain("aria-haspopup");
  });
  it("associates a disabled action with a visible explanation", () => {
    const html = renderToStaticMarkup(createElement(ActionForm, { label: "Generar PDF", intent: "issue", values: {}, disabled: true, disabledReason: "Guarda los cambios antes de continuar." }));
    const helpId = html.match(/aria-describedby="([^"]+)"/)?.[1];
    expect(helpId).toBeDefined();
    expect(html).toContain(`id="${helpId}"`);
    expect(html).toContain("Guarda los cambios antes de continuar.");
    expect(html).toContain('<fieldset disabled=""');
  });
  it("does not display an obsolete reason when the action is enabled", () => {
    const html = renderToStaticMarkup(createElement(ActionForm, { label: "Generar PDF", intent: "issue", values: {}, disabledReason: "Guarda los cambios antes de continuar." }));
    expect(html).not.toContain("Guarda los cambios antes de continuar.");
    expect(html).not.toContain("aria-describedby");
  });
});
