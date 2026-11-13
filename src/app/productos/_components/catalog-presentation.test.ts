import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { CatalogHeader } from "./catalog-header";
import { CatalogBrowser, type CatalogProduct } from "./catalog-browser";
import { ProductGallery } from "./product-gallery";
import { ProductInquiry } from "./product-inquiry";
import { CatalogBackLink } from "./catalog-back-link";
import { ListItemEditor } from "./quote-list";
import { CustomIdeaDialog } from "./custom-idea-dialog";
import QuoteListPage from "../lista/page";

vi.mock("../actions", () => ({ submitQuoteRequest: vi.fn() }));
vi.mock("../idea-actions", () => ({ submitCustomIdea: vi.fn() }));

const products: CatalogProduct[] = [{ id: "one", slug: "lunar", name: "Lámpara lunar", category: "Decoración", publicDescription: "Personalizable", price: "$150.00", image: null }];

describe("customer catalog presentation", () => {
  it("offers light and dark appearance in the public header without a back icon", () => {
    const html = renderToStaticMarkup(createElement(CatalogHeader));
    expect(html).toContain('href="/productos"');
    expect(html).toContain("nexus-horizontal.svg");
    expect(html).toContain("nexus-02-horizontal-dark.png");
    expect(html).not.toContain("brightness-0");
    expect(html).toContain('aria-label="Activar modo oscuro"');
    expect(html).not.toContain("<select");
    expect(html).not.toContain("Sistema");
    expect(html).not.toContain("Volver al catálogo");
    expect(html).toContain('href="/productos/lista"');
    expect(html).toContain("Mi lista");
  });

  it("provides an icon-only accessible catalog back link", () => {
    const html = renderToStaticMarkup(createElement(CatalogBackLink));
    expect(html).toContain('aria-label="Volver al catálogo"');
    expect(html).toContain('href="/productos"');
    expect(html).toContain("lucide-arrow-left");
    expect(html).not.toContain(">Volver al catálogo<");
  });
  it("places the product detail back link before the logo in the public header", () => {
    const html = renderToStaticMarkup(createElement(CatalogHeader, { showBack: true }));
    expect(html.match(/aria-label="Volver al catálogo"/g)).toHaveLength(1);
    expect(html.indexOf('aria-label="Volver al catálogo"')).toBeLessThan(html.indexOf('aria-label="Nexus 3D · Ir al catálogo"'));
    expect(html).toContain("size-11");
    expect(html).toContain('href="/productos/lista"');
    expect(html).toContain('aria-label="Activar modo oscuro"');
  });
  it("places the quote list back only in its header, before the logo", () => {
    const html = renderToStaticMarkup(createElement(QuoteListPage));
    expect(html.match(/aria-label="Volver al catálogo"/g)).toHaveLength(1);
    expect(html.indexOf('aria-label="Volver al catálogo"')).toBeLessThan(html.indexOf('aria-label="Nexus 3D · Ir al catálogo"'));
    expect(html.slice(html.indexOf("</header>") + 9)).not.toContain('aria-label="Volver al catálogo"');
  });

  it("uses an accessible borderless appearance icon on mobile and desktop", () => {
    const html = renderToStaticMarkup(createElement(CatalogHeader));
    const button = html.match(/<button[^>]*aria-label="Activar modo oscuro"[^>]*>(.*?)<\/button>/);
    expect(button?.[0]).toContain("size-11");
    expect(button?.[0].match(/class="([^"]*)"/)?.[1]).not.toContain("hidden");
    expect(button?.[0]).not.toMatch(/\bborder(?:-|\s)/);
    expect(button?.[0]).toContain("focus-visible:outline-2");
    expect(button?.[1]).toContain("lucide-sun");
    expect(button?.[1]).not.toContain("Claro");
    expect(button?.[1]).not.toContain("Oscuro");
    expect(html).not.toContain("<select");
  });

  it("shows only the list icon and count on mobile and desktop while retaining an accessible name", () => {
    const html = renderToStaticMarkup(createElement(CatalogHeader));
    const link = html.match(/<a[^>]*href="\/productos\/lista"[^>]*>(.*?)<\/a>/);
    expect(link?.[0]).toContain('aria-label="Mi lista de cotización (0)"');
    expect(link?.[1]).toContain("lucide-clipboard-list");
    expect(link?.[1]).not.toContain("Mi lista");
    expect(link?.[1]).toContain('<span aria-hidden="true">(0)</span>');
  });

  it("renders compact list rows with a photo, quantity, removal and collapsed customization", () => {
    const html = renderToStaticMarkup(createElement(ListItemEditor, { item: { id: "one", slug: "lunar", name: "Lámpara", quantity: 2, message: "Azul", image: { url: "/brand/favicon-transparent.png", alt: "Vista frontal" } } }));
    expect(html).toContain('alt="Vista frontal"');
    expect(html).toContain('href="/productos/lunar"');
    expect(html).toContain('value="2"');
    expect(html).toContain("Eliminar Lámpara de la lista");
    expect(html).toContain("Con indicaciones");
    expect(html).not.toMatch(/<details[^>]*\bopen=/);
    expect(html).toContain("Azul");
  });

  it("preserves legacy list items without photographs", () => {
    const html = renderToStaticMarkup(createElement(ListItemEditor, { item: { id: "one", slug: "lunar", name: "Lámpara", quantity: 1, message: "" } }));
    expect(html).toContain("Imagen próximamente");
    expect(html).toContain("Personalización");
  });

  it("renders accessible discovery controls and product links in the initial HTML", () => {
    const html = renderToStaticMarkup(createElement(CatalogBrowser, { products }));
    expect(html).toContain('<label for="catalog-search" class="mb-2 block text-sm font-semibold">Buscar</label>');
    expect(html).toContain('type="search"');
    expect(html).toContain('<label for="catalog-category"');
    expect(html).toContain('<select id="catalog-category"');
    expect(html).toContain('<option value="" selected="">Todas las categorías</option>');
    expect(html).toContain('<option value="Decoración">Decoración</option>');
    expect(html).not.toContain("aria-pressed");
    expect(html).toContain('href="/productos/lunar"');
    expect(html).toContain("Lámpara lunar");
    expect(html).toContain("$150.00");
    expect(html).toContain("Imagen próximamente");
    expect(html).toContain("Agregar a mi lista");
    expect(html).toContain("¿No encuentras lo que buscas?");
    expect(html).toContain("Comparte tu idea");
    expect(html).toMatch(/<\/a><button[^>]*aria-label="Agregar Lámpara lunar a mi lista de cotización"/);
  });

  it("lists each category only once in the dropdown", () => {
    const html = renderToStaticMarkup(createElement(CatalogBrowser, { products: [...products, { ...products[0], id: "two", slug: "otra" }, { ...products[0], id: "three", slug: "soporte", category: "Accesorios" }] }));
    expect(html.match(/<option value="Decoración">/g)).toHaveLength(1);
    expect(html).toContain('<option value="Accesorios">Accesorios</option>');
  });

  it("places search and category in a shared desktop row below the catalog heading", () => {
    const html = renderToStaticMarkup(createElement(CatalogBrowser, { products }));
    const group = html.match(/<div role="group" aria-label="Buscar y filtrar productos" class="([^"]*)">/);
    expect(group?.[1]).toContain("flex-col");
    expect(group?.[1]).toContain("sm:flex-row");
    expect(group?.[1]).toContain("sm:items-end");
    expect(group?.[1]).toContain("sm:justify-between");
    expect(html).toContain('class="relative min-w-0 w-full sm:flex-1"');
    expect(html).toContain('class="w-full sm:w-64 sm:shrink-0"');
    expect(html.indexOf("Explora el catálogo")).toBeLessThan(group!.index!);
    expect(html.indexOf('id="catalog-search"')).toBeGreaterThan(group!.index!);
    expect(html.indexOf('id="catalog-category"')).toBeGreaterThan(html.indexOf('id="catalog-search"'));
  });

  it("renders at most 20 products with accessible pagination controls", () => {
    const manyProducts = Array.from({ length: 45 }, (_, index) => ({ ...products[0], id: String(index), slug: `product-${index + 1}`, name: `Producto ${index + 1}` }));
    const html = renderToStaticMarkup(createElement(CatalogBrowser, { products: manyProducts }));
    expect(html.match(/<article\b/g)).toHaveLength(20);
    expect(html).toContain('href="/productos/product-20"');
    expect(html).not.toContain('href="/productos/product-21"');
    expect(html).toContain("45 productos");
    expect(html).toContain("Mostrando 1–20");
    expect(html).toContain("Página 1 de 3");
    expect(html).toContain('aria-label="Paginación del catálogo"');
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>Anterior<\/button>/);
    const next = html.match(/<button[^>]*>Siguiente<\/button>/)?.[0];
    expect(next).toBeDefined();
    expect(next).not.toMatch(/\sdisabled=""/);
  });

  it.each([0, 1, 20])("does not show pagination for %i products", count => {
    const html = renderToStaticMarkup(createElement(CatalogBrowser, { products: Array.from({ length: count }, (_, index) => ({ ...products[0], id: String(index) })) }));
    expect(html).not.toContain('aria-label="Paginación del catálogo"');
    expect(html.match(/<article\b/g) ?? []).toHaveLength(count);
  });

  it("renders a useful empty catalog without a dead category selector", () => {
    const html = renderToStaticMarkup(createElement(CatalogBrowser, { products: [] }));
    expect(html).toContain("Estamos preparando nuevas ideas");
    expect(html).not.toContain("Limpiar filtros");
    expect(html).not.toContain('id="catalog-category"');
    expect(html).toContain("Compartir mi idea");
  });

  it("provides a full-screen mobile idea dialog with references and prospect contact fields", () => {
    const html = renderToStaticMarkup(createElement(CustomIdeaDialog, { onClose: vi.fn() }));
    expect(html).toContain("<dialog");
    expect(html).toContain("--idea-height,100dvh");
    expect(html).toContain("sm:max-w-xl");
    expect(html).toContain("Comparte tu idea");
    expect(html).toContain("Describe tu idea");
    expect(html).toContain('name="message" required=""');
    expect(html).toContain('type="file"');
    expect(html).toContain('accept="image/jpeg,image/png,image/webp"');
    expect(html).toContain("Máximo 2 MB en total");
    expect(html).toContain('name="phone"');
    expect(html).toContain("Solicitar cotización de mi idea");
    expect(html).not.toContain('name="productId"');
  });

  it("keeps the initial idea form compact while allowing overflow when content grows", () => {
    const html = renderToStaticMarkup(createElement(CustomIdeaDialog, { onClose: vi.fn() }));
    expect(html).toContain("overflow-y-auto");
    expect(html).not.toContain("overflow-y-scroll");
    expect(html).toContain('rows="3"');
    expect(html).toContain("grid-cols-[6.5rem_minmax(0,1fr)]");
    expect(html).toContain("grid-cols-2");
    expect(html).toContain("Agregar imágenes");
    expect(html).toContain("Agregar correo electrónico (opcional)");
    expect(html).not.toMatch(/<details[^>]*\bopen=/);
    expect(html).toContain("sm:bottom-auto");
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
    expect(html.match(/<summary[^>]*>(.*?)<\/summary>/)?.[1]).not.toContain("lucide-arrow-right");
    expect(html).toContain('autoComplete="name"');
    expect(html).toContain('autoComplete="email"');
    expect(html).toContain('autoComplete="tel"');
    expect(html).toContain("Sin compromiso de compra");
  });
});
