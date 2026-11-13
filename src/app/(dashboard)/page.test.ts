import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  business: vi.fn(), levels: vi.fn(), orders: vi.fn(), jobs: vi.fn(), payments: vi.fn(), expenses: vi.fn(), attention: vi.fn(),
}));
vi.mock("@/lib/auth/require-authenticated-user", () => ({ requireAuthenticatedUser: vi.fn() }));
vi.mock("@/db/primary-business", () => ({ getPrimaryBusiness: mocks.business }));
vi.mock("@/db/inventory-levels", () => ({ getInventoryLevels: mocks.levels }));
vi.mock("@/db/dashboard-attention", () => ({ getDashboardAttention: mocks.attention }));
vi.mock("@/db/client", () => ({ getPrisma: () => ({ order: { count: mocks.orders }, productionJob: { count: mocks.jobs }, payment: { aggregate: mocks.payments }, expense: { aggregate: mocks.expenses } }) }));
import Home from "./page";

beforeEach(() => {
  vi.resetAllMocks();
  mocks.business.mockResolvedValue({ id: "business", currencyCode: "MXN" });
  mocks.orders.mockResolvedValue(2); mocks.jobs.mockResolvedValue(3);
  mocks.payments.mockResolvedValue({ _sum: { amount: "1000" } });
  mocks.expenses.mockResolvedValue({ _sum: { amount: "200" } });
  mocks.levels.mockResolvedValue([{ id: "grams", stock: "100", low: true }, { id: "liters", stock: "2", low: false }, { id: "units", stock: "0", low: true }]);
  mocks.attention.mockResolvedValue({ requests: [], deliveries: [], pausedJobs: [] });
});

describe("dashboard metric clarity", () => {
  it("counts materials requiring replenishment without summing incompatible units", async () => {
    const html = renderToStaticMarkup(await Home());
    expect(mocks.levels).toHaveBeenCalledWith("business");
    expect(html).toMatch(/Materiales por reponer[\s\S]*?>2<\/p>/);
    expect(html).not.toContain("Material registrado");
    expect(html).not.toContain("102.000");
  });
  it("explicitly labels current operations and all-time cash flow", async () => {
    const html = renderToStaticMarkup(await Home());
    expect(html).toContain("Estado actual · Caja acumulada");
    expect(html).toContain("Balance de caja acumulado");
    expect(html).toContain("Cobros menos gastos de todo el historial");
    expect(html).toContain("En cola, imprimiendo o pausados");
    expect(html).not.toMatch(/>Hoy</);
  });
  it("handles an unconfigured business without fetching metrics", async () => {
    mocks.business.mockResolvedValue(null);
    expect(renderToStaticMarkup(await Home())).toContain("Materiales por reponer");
    expect(mocks.levels).not.toHaveBeenCalled();
    expect(mocks.attention).not.toHaveBeenCalled();
    expect(renderToStaticMarkup(await Home())).toContain("Configurar taller");
  });
  it("puts actionable pending records before summary, shortcuts and branding", async () => {
    mocks.attention.mockResolvedValue({ requests: [{ id: "request", name: "Ana" }], deliveries: [{ id: "order", dueDate: new Date("2026-11-14T00:00:00Z"), customer: { name: "Luis" } }], pausedJobs: [{ id: "job", orderItem: { description: "Figura lunar" } }] });
    const html = renderToStaticMarkup(await Home());
    expect(mocks.attention).toHaveBeenCalledWith("business");
    expect(html.indexOf("Requiere tu atención")).toBeLessThan(html.indexOf("Así está tu operación"));
    expect(html.indexOf("Así está tu operación")).toBeLessThan(html.indexOf("Acciones frecuentes"));
    expect(html.indexOf("Acciones frecuentes")).toBeLessThan(html.indexOf("Tu centro de operación"));
    expect(html).toContain('href="/cotizaciones/solicitudes/request"');
    expect(html).toContain('href="/pedidos/order"');
    expect(html).toContain('href="/produccion/job"');
    expect(html).toContain('href="/inventario?stock=bajo"');
  });
  it("explains empty task groups without implying the whole workshop is complete", async () => {
    const html = renderToStaticMarkup(await Home());
    expect(html).toContain("No hay solicitudes nuevas por atender");
    expect(html).toContain("No hay entregas pendientes con fecha asignada");
    expect(html).toContain("No hay trabajos pausados por revisar");
  });
});
