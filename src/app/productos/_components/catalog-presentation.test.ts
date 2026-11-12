import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { CatalogHeader } from "./catalog-header";
import { CatalogBrowser, type CatalogProduct } from "./catalog-browser";
import { ProductGallery } from "./product-gallery";
import { ProductInquiry } from "./product-inquiry";

vi.mock("../actions", () => ({ submitQuoteRequest: vi.fn() }));

const products: CatalogProduct[] = [{ id: "one", slug: "lunar", name: "Lámpara lunar", category: "Decoración", publicDescription: "Personalizable", price: "$150.00", image: null }];

describe("customer catalog presentation", () => {
  it("keeps the public header focused on the brand, without administrative theme controls", () => {
    const html = renderToStaticMarkup(createElement(CatalogHeader));
    expect(html).toContain('href="/productos"');
    expect(html).toContain("nexus-horizontal.svg");
    expect(html).toContain("nexus-02-horizontal-dark.png");
    expect(html).not.toContain("brightness-0");
    expect(html).not.toContain("<select");
    expect(html).not.toContain("Sistema");
    expect(html).toContain('href="/productos/lista"');
    expect(html).toContain("Mi lista");
  });

  it("renders accessible discovery controls and product links in the initial HTML", () => {
    const html = renderToStaticMarkup(createElement(CatalogBrowser, { products }));
    expect(html).toContain("Buscar productos");
    expect(html).toContain('type="search"');
    expect(html).toContain('aria-pressed="true"');
    expect(html).toContain('href="/productos/lunar"');
    expect(html).toContain("Lámpara lunar");
    expect(html).toContain("$150.00");
    expect(html).toContain("Imagen próximamente");
    expect(html).toContain("Agregar a mi lista");
    expect(html).toMatch(/<\/a><button[^>]*aria-label="Agregar Lámpara lunar a mi lista de cotización"/);
  });

  it("renders a useful empty catalog without dead filter buttons", () => {
    const html = renderToStaticMarkup(createElement(CatalogBrowser, { products: [] }));
    expect(html).toContain("Estamos preparando nuevas ideas");
    expect(html).not.toContain("Limpiar filtros");
  });

  it("provides gallery navigation and an accessible zoom dialog", () => {
    const html = renderToStaticMarkup(createElement(ProductGallery, { name: "Lámpara", images: [
      { id: "a", url: "/brand/favicon-transparent.png", alt: "Vista frontal" },
      { id: "b", url: "/brand/favicon-transparent.png", alt: "Vista lateral" },
    ] }));
    expect(html).toContain("Fotografía anterior");
    expect(html).toContain("Fotografía siguiente");
    expect(html).toContain("Ampliar fotografía");
    expect(html).toContain('aria-label="Fotografía ampliada de Lámpara"');
    expect(html).toContain("snap-mandatory");
    expect(html).toContain("object-contain");
    expect(html).not.toContain("<dialog open");
  });

  it("handles products without images without broken zoom controls", () => {
    const html = renderToStaticMarkup(createElement(ProductGallery, { name: "Pieza", images: [] }));
    expect(html).toContain("Fotografías próximamente");
    expect(html).not.toContain("Ampliar fotografía");
  });

  it("keeps inquiry progressive, with mobile action and labeled contact fields", () => {
    const html = renderToStaticMarkup(createElement(ProductInquiry, { productId: "one", productName: "Lámpara", price: "$150.00" }));
    expect(html).toContain('id="consulta"');
    expect(html).not.toMatch(/<details[^>]*\bopen=/);
    expect(html).toContain("Cotizar esta pieza");
    expect(html).toContain("Cotizar solo este producto");
    expect(html).toContain('autoComplete="name"');
    expect(html).toContain('autoComplete="email"');
    expect(html).toContain('autoComplete="tel"');
    expect(html).toContain("Sin compromiso de compra");
  });
});
