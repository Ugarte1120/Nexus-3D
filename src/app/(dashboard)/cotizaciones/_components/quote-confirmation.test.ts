import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { QuoteConfirmation } from "./quote-confirmation";

const render = (props: Partial<Parameters<typeof QuoteConfirmation>[0]> = {}) => renderToStaticMarkup(createElement(QuoteConfirmation, {
  open: false, kind: "accept", description: "Confirma solo si el cliente ya aceptó la propuesta.",
  summary: { reference: "COT-ABC12345", customer: "María López", total: "$1,250.00", quantity: 5 },
  pending: false, onConfirm: vi.fn(), onClose: vi.fn(), ...props,
}));

describe("quotation confirmation design and semantics", () => {
  it("labels the native dialog with its title and description and starts closed", () => {
    const html = render();
    const dialog = html.match(/<dialog[^>]*>/)?.[0];
    const title = html.match(/<h2 id="([^"]+)"/)?.[1];
    const description = html.match(/<p id="([^"]+)"/)?.[1];
    expect(title).toBeDefined();
    expect(description).toBeDefined();
    expect(dialog).toContain(`aria-labelledby="${title}"`);
    expect(dialog).toContain(`aria-describedby="${description}"`);
    expect(dialog).not.toMatch(/\sopen(?:=|\s|>)/);
  });
  it("shows the actual quote reference, customer, quantities and total", () => {
    const html = render();
    for (const text of ["COT-ABC12345", "María López", "$1,250.00", "5 unidades cotizadas", "Total de la propuesta"]) expect(html).toContain(text);
    expect(render({ summary: { reference: "COT-ONE", customer: "", total: "$100.00", quantity: 1 } })).toContain("1 unidad cotizada");
  });
  it("distinguishes customer acceptance from internal approval and order creation", () => {
    const html = render();
    expect(html).toContain("Confirmación del cliente");
    expect(html).toContain("Confirmar aceptación");
    expect(html).toContain("se creará uno nuevo si no hay coincidencias");
    expect(html).toContain("El pedido no se crea todavía");
    expect(html).toContain("Volver a revisar");
    expect(html).toContain("Nada cambiará hasta que confirmes");
  });
  it("explains PDF immutability without claiming to send or create a customer", () => {
    const html = render({ kind: "issue" });
    expect(html).toContain("Generar PDF definitivo");
    expect(html).toContain("dejará de ser editable");
    expect(html).toContain("no la marca como enviada y no crea al cliente");
  });
  it("uses explicit destructive labels and styling for closing proposals", () => {
    expect(render({ kind: "reject" })).toContain("Confirmar rechazo");
    expect(render({ kind: "expire" })).toContain("Marcar como vencida");
    expect(render({ kind: "reject" })).toContain("bg-danger-solid");
    expect(render()).toContain("bg-accent-400 text-on-accent");
  });
  it("shows a busy state and disables every action while saving", () => {
    const html = render({ pending: true });
    expect(html).toContain('aria-busy="true"');
    expect(html).toContain("Procesando…");
    expect(html).toContain("Estamos guardando los cambios");
    const buttons = html.match(/<button[^>]*>/g)!;
    expect(buttons).toHaveLength(3);
    buttons.forEach(button => expect(button).toMatch(/\sdisabled=""/));
  });
  it("renders recoverable errors inside the confirmation dialog", () => {
    const html = render({ error: "Revisa la coincidencia del cliente." });
    expect(html).toContain('role="alert"');
    expect(html).toContain("Revisa la coincidencia del cliente.");
    expect(html).toContain("Confirmar aceptación");
  });
  it("bounds dialog content independently from the persistent header and footer", () => {
    const html = render();
    expect(html).toContain("quote-dialog-layout");
    expect(html).toContain("min-h-0 space-y-4 overflow-y-auto");
    expect(html).toContain("shrink-0 border-t");
    expect(html).toContain("safe-area-inset-bottom");
  });
  it("explains revocation without implying already downloaded files are removed", () => {
    const html = render({ kind: "revoke" });
    expect(html).toContain("Revocar ligas");
    expect(html).toContain("Los archivos ya descargados no se eliminan");
    expect(html).toContain("bg-danger-solid");
  });
  it("supports generic confirmations without requiring a quotation summary", () => {
    const html = render({ kind: "default", summary: undefined });
    expect(html).toContain("Confirma el");
    expect(html).toContain("Confirmar y continuar");
    expect(html).not.toContain("Resumen de la cotización");
  });
});
