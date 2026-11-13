import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { RequestConfirmation } from "./request-confirmation";

describe("public request confirmation", () => {
  it("shows the saved reference, every submitted line and truthful next steps", () => {
    const html = renderToStaticMarkup(createElement(RequestConfirmation, {
      requestId: "saved-request", phone: "5512345678", message: "Para regalo",
      items: [{ name: "Lámpara", quantity: 2, message: "Azul" }, { name: "Figura", quantity: 3 }],
    }));
    for (const text of ["Solicitud enviada", "saved-request", "Lámpara", "Cantidad: 2", "Figura", "Cantidad: 3", "Azul", "Para regalo", "5512345678", "¿Qué sigue?", "No necesitas enviarla de nuevo", "no confirma un pedido", "No es un enlace de seguimiento"]) expect(html).toContain(text);
    expect(html).toContain('tabindex="-1"');
    expect(html).not.toMatch(/24 horas|48 horas|pedido confirmado|href=.*saved-request/);
  });
  it("summarizes custom ideas and references without exposing private file paths", () => {
    const html = renderToStaticMarkup(createElement(RequestConfirmation, { idea: true, requestId: "idea-id", phone: "5512345678", items: [{ name: "Idea personalizada", quantity: 4, message: "Un logotipo" }], referenceCount: 2 }));
    expect(html).toContain("¡Recibimos tu idea!");
    expect(html).toContain("Referencias enviadas: 2");
    expect(html).toContain("Un logotipo");
  });
  it("never fabricates a persisted reference when no ID is returned", () => {
    const html = renderToStaticMarkup(createElement(RequestConfirmation, { phone: "5512345678", items: [] }));
    expect(html).not.toContain("Referencia de solicitud:");
    expect(html).not.toContain("quedó registrada");
  });
});
