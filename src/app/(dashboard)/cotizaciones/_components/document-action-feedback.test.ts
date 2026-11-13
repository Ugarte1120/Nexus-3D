import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("../sharing-actions", () => ({ prepareQuoteWhatsApp: vi.fn() }));
import { PdfActions } from "./pdf-actions";
import { WhatsAppActions } from "./whatsapp-actions";

describe("document control explanations", () => {
  it("uses the actual PDF block reason instead of always asking to save", () => {
    const html = renderToStaticMarkup(createElement(PdfActions, { quoteId: "quote", issued: false, disabled: true, disabledReason: "Recarga el detalle antes de continuar." }));
    expect(html).toContain("Recarga el detalle antes de continuar.");
    expect(html).not.toContain("Guarda los cambios antes de generar el PDF.");
    expect(html.match(/aria-describedby=/g)).toHaveLength(2);
  });
  it.each([
    [{ phone: "" }, "El teléfono no es válido para WhatsApp"],
    [{ closed: true }, "cotización rechazada o vencida"],
    [{ disabled: true, disabledReason: "Espera a que termine el guardado." }, "Espera a que termine el guardado."],
  ])("explains unavailable WhatsApp actions: %j", (patch, message) => {
    const html = renderToStaticMarkup(createElement(WhatsAppActions, { quoteId: "quote", phone: "525512345678", disabled: false, closed: false, ...patch }));
    expect(html).toContain(message);
    const helpId = html.match(/aria-describedby="([^"]+)"/)?.[1];
    expect(helpId).toBeDefined();
    expect(html).toContain(`id="${helpId}"`);
  });
});
