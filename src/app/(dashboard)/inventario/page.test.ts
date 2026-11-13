import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ materials: vi.fn(), technologies: vi.fn(), levels: vi.fn() }));
vi.mock("@/lib/auth/require-authenticated-user", () => ({ requireAuthenticatedUser: vi.fn() }));
vi.mock("@/db/primary-business", () => ({ requirePrimaryBusiness: async () => ({ id: "shop", currencyCode: "MXN" }) }));
vi.mock("@/db/client", () => ({ getPrisma: () => ({ material: { findMany: mocks.materials }, technologyProfile: { findMany: mocks.technologies } }) }));
vi.mock("@/db/inventory-levels", () => ({ getInventoryLevels: mocks.levels }));
vi.mock("./inventory-forms", () => ({ MaterialForm: () => createElement("form", { "data-testid": "material-form" }), InventoryMovementForm: () => createElement("form", { "data-testid": "movement-form" }) }));
import InventoryPage from "./page";

beforeEach(() => {
  vi.resetAllMocks();
  mocks.technologies.mockResolvedValue([]);
  mocks.materials.mockResolvedValue([
    { id: "healthy", name: "Acrílico", unit: "UNIT", unitCost: "20", reorderPoint: "1", category: "Accesorios" },
    { id: "low", name: "PLA blanco", unit: "GRAM", unitCost: "0.4", reorderPoint: "100", category: "PLA" },
  ]);
  mocks.levels.mockResolvedValue([{ id: "healthy", stock: "20", low: false }, { id: "low", stock: "100", low: true }]);
});

describe("stock-first inventory", () => {
  it("shows restocking alerts and both forms hidden by default", async () => {
    const html = renderToStaticMarkup(await InventoryPage());
    expect(html).toContain("1 material requiere reposición");
    expect(html).toContain("100.000 g");
    expect(html).toContain("20.000 u");
    expect(html.match(/<section[^>]*hidden=""/g)).toHaveLength(2);
    expect(html).toContain('aria-expanded="false"');
    const stock = html.slice(html.indexOf('id="existencias"'));
    expect(stock.indexOf("PLA blanco")).toBeLessThan(stock.indexOf("Acrílico"));
    expect(stock).toContain("Por reponer");
    expect(stock).toContain("Sobre el mínimo");
  });
  it("supports the dashboard low-stock shortcut without hiding other materials permanently", async () => {
    const html = renderToStaticMarkup(await InventoryPage({ searchParams: Promise.resolve({ stock: "bajo" }) }));
    expect(html).toContain("PLA blanco");
    expect(html).not.toContain("Acrílico");
    expect(html).toContain('href="/inventario"');
    expect(html).toMatch(/<a(?=[^>]*href="\/inventario\?stock=bajo")(?=[^>]*aria-current="page")[^>]*>/);
    expect(html).toContain("1 de 2 materiales");
  });
  it("distinguishes an empty restocking filter from an empty inventory", async () => {
    mocks.levels.mockResolvedValue([{ id: "healthy", stock: "20", low: false }, { id: "low", stock: "200", low: false }]);
    const html = renderToStaticMarkup(await InventoryPage({ searchParams: Promise.resolve({ stock: "bajo" }) }));
    expect(html).toContain("No hay materiales por reponer");
    expect(html).toContain("Todos los materiales están por encima de su mínimo");
    expect(html).not.toContain("Registra tu primer material");
  });
  it("explains the first action when no material exists", async () => {
    mocks.materials.mockResolvedValue([]); mocks.levels.mockResolvedValue([]);
    const html = renderToStaticMarkup(await InventoryPage());
    expect(html).toContain("Abre «Nuevo material» para registrar el primero");
    expect(html).toContain("0 de 0 materiales");
    expect(html).not.toContain("Todos los materiales están por encima");
  });
});
