import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { BackLink } from "./back-link";
import { BackToCatalogLink } from "../catalogo/_components/back-to-catalog-link";

describe("shared dashboard back link", () => {
  it("preserves an explicit quotation destination and visible accessible label", () => {
    const html = renderToStaticMarkup(BackLink({ href: "/cotizaciones", children: "Volver a cotizaciones" }));
    expect(html).toContain('href="/cotizaciones"');
    expect(html).toContain("Volver a cotizaciones");
    expect(html).toContain('aria-hidden="true"');
    expect(html).not.toContain('role="button"');
  });

  it("uses the existing catalog design with touch, focus and reduced-motion support", () => {
    const html = renderToStaticMarkup(BackLink({ href: "/cotizaciones", children: "Volver a cotizaciones" }));
    for (const token of ["rounded-xl", "border-line", "bg-surface", "shadow-sm", "min-h-11", "focus-visible:outline-2", "motion-safe:group-hover:-translate-x-0.5"]) {
      expect(html).toContain(token);
    }
  });

  it("keeps the existing catalog return route and label", () => {
    const html = renderToStaticMarkup(createElement(BackToCatalogLink));
    expect(html).toContain('href="/catalogo"');
    expect(html).toContain("Volver al catálogo");
  });
});
