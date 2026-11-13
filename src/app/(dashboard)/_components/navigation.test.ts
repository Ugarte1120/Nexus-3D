import { describe, expect, it } from "vitest";
import { getNavigationTitle, isNavigationItemActive, mobileNavigationItems, navigationItems } from "./navigation";

describe("dashboard navigation", () => {
  it("prioritizes the everyday mobile workflows", () => {
    expect(mobileNavigationItems.map(item => item.href)).toEqual(["/", "/calculadora", "/catalogo", "/pedidos"]);
    expect(isNavigationItemActive("/catalogo/nuevo", "/catalogo")).toBe(true);
  });
  it("uses the same module names on mobile and desktop", () => {
    for (const item of mobileNavigationItems) {
      expect(item.label).toBe(navigationItems.find(desktop => desktop.href === item.href)?.label);
    }
    expect(mobileNavigationItems.find(item => item.href === "/catalogo")?.label).toBe("Catálogo");
  });
  it("exposes the standalone calculator separately from saved quotes", () => {
    expect(navigationItems.find(item => item.href === "/calculadora")?.label).toBe("Calculadora");
    expect(getNavigationTitle("/calculadora")).toBe("Calculadora");
    expect(isNavigationItemActive("/calculadora", "/cotizaciones")).toBe(false);
  });
  it("only marks Inicio as active on the root route", () => {
    expect(isNavigationItemActive("/", "/")).toBe(true);
    expect(isNavigationItemActive("/catalogo", "/")).toBe(false);
  });

  it("keeps a module active on nested routes", () => {
    expect(isNavigationItemActive("/inventario", "/inventario")).toBe(true);
    expect(
      isNavigationItemActive("/inventario/materiales", "/inventario"),
    ).toBe(true);
    expect(isNavigationItemActive("/pedidos", "/inventario")).toBe(false);
  });

  it("resolves the title from the current route", () => {
    expect(getNavigationTitle("/cotizaciones")).toBe("Cotizaciones");
    expect(getNavigationTitle("/ruta-desconocida")).toBe("Nexus 3D");
  });
});
