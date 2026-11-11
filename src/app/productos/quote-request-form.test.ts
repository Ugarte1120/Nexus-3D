import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("./actions", () => ({ submitQuoteRequest: vi.fn() }));
import { QuoteRequestForm } from "./quote-request-form";

describe("public quotation contact fields", () => {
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
});
