import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ProductThumbnail, QuoteReference } from "./operations-card-details";

describe("operational card quotation reference", () => {
  it("links the existing folio to the exact source quotation", () => {
    const html = renderToStaticMarkup(createElement(QuoteReference, { quoteId: "abcdef12-3456" }));
    expect(html).toContain('href="/cotizaciones/abcdef12-3456"');
    expect(html).toContain("COT-ABCDEF12");
    expect(html).toMatch(/Cotización:<\/span><a\b/);
    expect(html).toContain("min-h-11");
  });

  it("identifies direct orders without inventing a quotation link", () => {
    const html = renderToStaticMarkup(createElement(QuoteReference, { quoteId: null }));
    expect(html).toContain("Pedido directo");
    expect(html).not.toContain("href=");
  });
});

describe("operational product thumbnail", () => {
  it("renders the supplied primary image with its accessible description", () => {
    const html = renderToStaticMarkup(createElement(ProductThumbnail, {
      description: "Pieza personalizada", image: { publicUrl: "/product.jpg", altText: "Vista frontal" },
    }));
    expect(html).toContain("product.jpg");
    expect(html).toContain('alt="Vista frontal"');
    expect(html).toContain("object-contain");
    expect(html).toContain("size-16 shrink-0");
    expect(html).toContain("sm:size-20");
  });

  it("uses the product description when no alternative image text exists", () => {
    const html = renderToStaticMarkup(createElement(ProductThumbnail, {
      description: "Soporte", image: { publicUrl: "/product.jpg", altText: null },
    }));
    expect(html).toContain('alt="Soporte"');
  });

  it("shows an accessible placeholder when no product or image exists", () => {
    for (const image of [undefined, null]) {
      const html = renderToStaticMarkup(createElement(ProductThumbnail, { description: "Soporte", image }));
      expect(html).toContain('aria-label="Sin foto: Soporte"');
      expect(html).toContain("Sin foto");
      expect(html).not.toContain("<img");
    }
  });
});
