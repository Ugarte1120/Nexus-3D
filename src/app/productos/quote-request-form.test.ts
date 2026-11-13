import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("./actions", () => ({ submitQuoteRequest: vi.fn() }));
import { QuoteRequestForm } from "./quote-request-form";

describe("public quotation contact fields", () => {
  it("provides the requested customization hint for individual product inquiries", () => {
    const html = renderToStaticMarkup(createElement(QuoteRequestForm, { productId: "product", productName: "Product" }));
    expect(html).toContain('placeholder="Aquí agrega si deseas alguna caracteristica especial, algun nombre o algun logotipo"');
  });
  it("marks the phone as required but keeps email optional", () => {
    const html = renderToStaticMarkup(createElement(QuoteRequestForm, { productId: "product", productName: "Product" }));
    const phone = html.match(/<input\b[^>]*name="phone"[^>]*>/)?.[0];
    const email = html.match(/<input\b[^>]*name="email"[^>]*>/)?.[0];
    expect(phone).toContain("required");
    expect(phone).toContain('type="tel"');
    expect(email).toBeDefined();
    expect(email).not.toContain("required");
    expect(html).toContain("Teléfono (obligatorio)");
    expect(html).toContain("Correo electrónico (opcional)");
    expect(html).not.toContain("Ingresa al menos correo o teléfono");
  });
  it("supports a multi-product request with one set of contact fields and no purchase language", () => {
    const html = renderToStaticMarkup(createElement(QuoteRequestForm, { items: [{ productId: "first", quantity: 2, message: "Blue" }, { productId: "second", quantity: 3, message: null }] }));
    expect(html).toContain('name="items"');
    expect(html).not.toContain('name="productId"');
    expect(html).not.toContain('name="quantity"');
    expect(html.match(/name="phone"/g)).toHaveLength(1);
    expect(html).toContain("Comentarios generales (opcional)");
    expect(html).toContain("Enviar solicitud de cotización");
    expect(html).not.toMatch(/carrito|checkout|pagar|finalizar compra/i);
  });
});
