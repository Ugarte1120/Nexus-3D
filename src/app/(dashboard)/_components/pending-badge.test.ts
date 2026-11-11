import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { hiddenPendingCount } from "@/domain/operations/pending-counts";
import { PendingBadge } from "./pending-badge";

vi.mock("next/navigation", () => ({ usePathname: () => "/cotizaciones" }));
vi.mock("next/link", async () => {
  const { createElement } = await import("react");
  return {
    default: ({ children, href }: { children: React.ReactNode; href: string }) => createElement("a", { href }, children),
    useLinkStatus: () => ({ pending: false }),
  };
});

import { DashboardNavigation } from "./dashboard-navigation";
import { MobileBottomNavigation } from "./mobile-bottom-navigation";

const pendingCounts = { "/cotizaciones": 3, "/pedidos": 2, "/produccion": 1, "/inventario": 4 };

describe("pending badge presentation", () => {
  it.each([1, 9])("uses equal fixed dimensions without padding for a single digit (%s)", count => {
    const html = renderToStaticMarkup(createElement(PendingBadge, { count }));
    expect(html).toContain("size-5");
    expect(html).not.toContain("px-1.5");
    expect(html).not.toContain("py-0.5");
  });

  it.each([10, 99, 100])("allows room for multiple digits (%s) without increasing height", count => {
    const html = renderToStaticMarkup(createElement(PendingBadge, { count }));
    expect(html).toContain("h-5 min-w-5 px-1.5");
    expect(html).not.toContain("py-0.5");
  });

  it("uses the theme-independent solid red background with white text", () => {
    const html = renderToStaticMarkup(createElement(PendingBadge, { count: 3 }));
    expect(html).toContain("bg-danger-solid");
    expect(html).toContain("text-white");
    expect(html).not.toContain("bg-red-600");
  });

  it("hides zero/missing counts and caps only the visual number", () => {
    expect(renderToStaticMarkup(createElement(PendingBadge, { count: 0 }))).toBe("");
    expect(renderToStaticMarkup(createElement(PendingBadge))).toBe("");
    const html = renderToStaticMarkup(createElement(PendingBadge, { count: 120 }));
    expect(html).toContain('aria-hidden="true">99+');
    expect(html).toContain("120 pendientes");
    expect(renderToStaticMarkup(createElement(PendingBadge, { count: 1 }))).toContain("1 pendiente");
  });

  it.each(["desktop", "mobile"] as const)("shows four section counters in the %s menu", variant => {
    const html = renderToStaticMarkup(createElement(DashboardNavigation, { variant, pendingCounts }));
    for (const count of [1, 2, 3, 4]) expect(html).toContain(`${count} ${count === 1 ? "pendiente" : "pendientes"}`);
  });

  it("shows orders directly and aggregates only hidden sections in More", () => {
    expect(hiddenPendingCount(pendingCounts, ["/", "/calculadora", "/catalogo", "/pedidos"])).toBe(8);
    const html = renderToStaticMarkup(createElement(MobileBottomNavigation, { pendingCounts }));
    expect(html).toContain("2 pendientes");
    expect(html).toContain("8 pendientes en otras secciones");
    expect(hiddenPendingCount({}, [])).toBe(0);
  });
});
