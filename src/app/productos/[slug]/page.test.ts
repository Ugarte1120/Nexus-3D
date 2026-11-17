import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/db/primary-business", () => ({ getPrimaryBusiness: async () => ({ id: "business", currencyCode: "MXN" }) }));
const mocks = vi.hoisted(() => ({ manualPrice: null as string | null }));
vi.mock("@/db/client", () => ({ getPrisma: () => ({ product: { findFirst: async () => ({ id: "product", slug: "lampara", name: "Lámpara lunar", category: "Decoración", suggestedPrice: "150", manualPrice: mocks.manualPrice, publicDescription: "Pieza personalizada", images: [] }) } }) }));
vi.mock("../actions", () => ({ submitQuoteRequest: vi.fn() }));
vi.mock("../idea-actions", () => ({ submitCustomIdea: vi.fn() }));
import PublicProductPage from "./page";
beforeEach(() => { mocks.manualPrice = null; });

describe("public product detail navigation", () => {
  it("shows the manual selling price instead of the suggested price", async () => {
    mocks.manualPrice = "249.50";
    const html = renderToStaticMarkup(await PublicProductPage({ params: Promise.resolve({ slug: "lampara" }) }));
    expect(html).toContain("$249.50");
    expect(html).not.toContain("$150.00");
  });
  it("keeps the back button in the header instead of beside the product title", async () => {
    const html = renderToStaticMarkup(await PublicProductPage({ params: Promise.resolve({ slug: "lampara" }) }));
    const header = html.match(/<header\b[\s\S]*?<\/header>/)?.[0] ?? "";
    expect(header).toContain('aria-label="Volver al catálogo"');
    expect(html.match(/aria-label="Volver al catálogo"/g)).toHaveLength(1);
    expect(html.indexOf('aria-label="Volver al catálogo"')).toBeLessThan(html.indexOf("Fotografías próximamente"));
    expect(html).toMatch(/<h1\b[^>]*>Lámpara lunar<\/h1>/);
    expect(html.slice(html.indexOf("</header>") + 9)).not.toContain('aria-label="Volver al catálogo"');
  });
});
