import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";

const route = vi.hoisted(() => ({ pathname: "/catalogo/nuevo" }));
vi.mock("next/navigation", () => ({ usePathname: () => route.pathname }));
import { getMobileBackDestination, MobileBackLink } from "./mobile-back-link";
import { BackLink } from "./back-link";

describe("mobile header back navigation", () => {
  it.each([
    ["/catalogo/nuevo", "/catalogo"], ["/catalogo/pieza/editar", "/catalogo"],
    ["/cotizaciones/quote", "/cotizaciones"], ["/cotizaciones/solicitudes/request", "/cotizaciones"],
    ["/pedidos/order", "/pedidos"], ["/produccion/job", "/produccion"],
  ])("uses an explicit parent for %s", (pathname, href) => {
    route.pathname = pathname;
    const html = renderToStaticMarkup(createElement(MobileBackLink));
    expect(html).toContain(`href="${href}"`);
    expect(html).toContain('aria-label="Volver');
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain("size-11");
    expect(html).not.toMatch(/>Volver/);
  });
  it.each(["/", "/catalogo", "/cotizaciones", "/pedidos", "/produccion", "/perfil", "/usuarios", "/catalogo/other", "/cotizaciones/solicitudes/request/other"])("does not invent a back destination for %s", pathname => {
    expect(getMobileBackDestination(pathname)).toBeNull();
  });
  it("keeps content backs desktop-only and puts the mobile arrow before the logo", () => {
    const html = renderToStaticMarkup(BackLink({ href: "/catalogo", children: "Volver al catálogo" }));
    expect(html).toContain("group hidden");
    expect(html).toContain("lg:inline-flex");
    const layout = readFileSync(new URL("../layout.tsx", import.meta.url), "utf8");
    expect(layout).toContain('<MobileBackLink /><BrandLogo');
  });
});
