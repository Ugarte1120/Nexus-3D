import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Prisma } from "@/generated/prisma/client";

const mocks = vi.hoisted(() => ({
  orders: vi.fn(), jobs: vi.fn(), order: vi.fn(), job: vi.fn(), auth: vi.fn(), items: vi.fn(),
}));
vi.mock("@/db/client", () => ({ getPrisma: () => ({
  customer: { findMany: async () => [] },
  product: { findMany: async () => [] },
  order: { findMany: mocks.orders, findFirst: mocks.order },
  orderItem: { findMany: mocks.items },
  printer: { findMany: async () => [] },
  productionJob: { findMany: mocks.jobs, findFirst: mocks.job },
}) }));
vi.mock("@/db/primary-business", () => ({ requirePrimaryBusiness: async () => ({ id: "business", currencyCode: "MXN" }) }));
vi.mock("@/lib/auth/require-authenticated-user", () => ({ requireAuthenticatedUser: mocks.auth }));
vi.mock("../pedidos/actions", () => ({ createOrder: vi.fn(), updateOrderStatus: vi.fn() }));
vi.mock("../produccion/actions", () => ({ createProductionJob: vi.fn(), updateProductionStatus: vi.fn() }));

import OrdersPage from "../pedidos/page";
import ProductionPage from "../produccion/page";
import OrderDetailPage from "../pedidos/[id]/page";
import ProductionDetailPage from "../produccion/[id]/page";

const product = { images: [{ publicUrl: "/primary.jpg", altText: "Foto principal" }] };
const imageQuery = { images: { orderBy: [{ position: "asc" }, { id: "asc" }], take: 1 } };

beforeEach(() => { vi.clearAllMocks(); mocks.auth.mockResolvedValue({ sub: "user" }); mocks.orders.mockResolvedValue([]); mocks.jobs.mockResolvedValue([]); mocks.order.mockResolvedValue(null); mocks.job.mockResolvedValue(null); mocks.items.mockResolvedValue([]); });

describe("order and production card traceability", () => {
  it("isolates each inbox by the authenticated user, business and module", async () => {
    mocks.auth.mockResolvedValue({ sub: "another-user" });
    const orders = await OrdersPage();
    const production = await ProductionPage();
    expect(orders.props.children.at(-1).props.storageKey).toBe("nexus:operations:v1:business:another-user:orders");
    expect(production.props.children.at(-1).props.storageKey).toBe("nexus:operations:v1:business:another-user:production");
    expect(orders.props.children.at(-1).key).toBe(orders.props.children.at(-1).props.storageKey);
  });
  it("spaces the production disclosure icon apart from its label", async () => {
    mocks.jobs.mockResolvedValue([]);
    const html = renderToStaticMarkup(await ProductionPage());
    const summary = html.match(/<summary\b[^>]*>[\s\S]*?<\/summary>/)?.[0];
    expect(summary).toMatch(/class="[^"]*\bflex\b[^"]*\bitems-center\b[^"]*\bgap-3\b/);
    expect(summary).toContain('aria-hidden="true"');
    expect(summary).toContain('</svg>Programar trabajo');
  });

  it("shows order products with whole-card navigation and leaves quotation references for detail", async () => {
    mocks.orders.mockResolvedValue([{
      id: "order-01", quoteId: "abcdef12-3456", status: "CONFIRMED", createdAt: new Date("2026-11-12"), dueDate: null, customer: { name: "Cliente" }, payments: [],
      items: [
        { id: "item-1", description: "Producto con foto", quantity: 2, unitPrice: 100, product, productionJobs: [] },
        { id: "item-2", description: "Producto sin foto", quantity: 1, unitPrice: 50, product: null, productionJobs: [] },
      ],
    }]);
    const html = renderToStaticMarkup(await OrdersPage());
    expect(html).not.toContain('href="/cotizaciones/abcdef12-3456"');
    expect(html).not.toContain("COT-ABCDEF12");
    expect(html).toContain("primary.jpg");
    expect(html).toMatch(/<h3\b[^>]*>[\s\S]*?Producto con foto[\s\S]*?<\/h3>/);
    expect(html).toContain("3 unidades");
    expect(html).toContain("+1 producto");
    expect(html).not.toContain("Producto sin foto");
    expect(html).toContain('href="/pedidos/order-01"');
    expect(html).toContain('aria-label="Abrir pedido PED-ORDER-01 de Cliente"');
    expect(html).toContain("after:inset-0");
    expect(html).not.toContain("Ver detalle");
    expect(html).toContain("Total del pedido");
    expect(html).toContain("Saldo pendiente");
    expect(html).not.toContain("Pagado");
    expect(html).not.toContain("Creado el");
    expect(html).not.toContain("min-h-24");
    expect(html).not.toContain("mt-auto");
    expect(html).toContain("Programar producción");
    expect(html).toContain("rounded-b-2xl border-t border-line bg-canvas/60 px-4 py-3");
    expect(html).toContain("grid-cols-[minmax(0,1fr)_12rem] max-[359px]:grid-cols-1");
    expect(html).not.toContain("Cambiar estado");
    expect(html).not.toContain('select name="status"');
    expect(mocks.orders).toHaveBeenCalledWith(expect.objectContaining({
      where: { businessId: "business" },
      include: expect.objectContaining({ items: { include: { product: { select: imageQuery }, productionJobs: true } } }),
    }));
  });

  it("shows production images with whole-card navigation and no quotation references", async () => {
    mocks.jobs.mockResolvedValue([
      { id: "job-01", status: "COMPLETED", createdAt: new Date("2026-11-12"), quantity: 2, estimatedMinutes: 30, printer: { name: "Impresora" }, orderItem: {
        description: "Pieza en producción", product, order: { id: "order-01", status: "READY", quoteId: "abcdef12-3456", customer: { name: "Cliente" } },
      } },
      { id: "job-02", status: "COMPLETED", createdAt: new Date("2026-11-12"), quantity: 1, estimatedMinutes: 10, printer: null, orderItem: {
        description: "Pieza directa", product: null, order: { id: "order-02", status: "READY", quoteId: null, customer: null },
      } },
    ]);
    const html = renderToStaticMarkup(await ProductionPage());
    expect(html).not.toContain('href="/cotizaciones/abcdef12-3456"');
    expect(html).not.toContain("COT-ABCDEF12");
    expect(html).toContain("primary.jpg");
    expect(html).toContain("Pieza en producción");
    expect(html).not.toContain("Pedido directo");
    expect(html).toContain('aria-label="Sin foto: Pieza directa"');
    expect(html).toContain('href="/produccion/job-01"');
    expect(html).toContain('aria-label="Abrir trabajo JOB-JOB-01 de Cliente"');
    expect(html).not.toContain("Ver detalle");
    expect(html).toContain("after:inset-0");
    expect(html).not.toContain("Creado el");
    expect(html).not.toContain("<footer");
    expect(mocks.jobs).toHaveBeenCalledWith(expect.objectContaining({
      where: { orderItem: { order: { businessId: "business" } } },
      include: expect.objectContaining({ orderItem: { include: {
        order: { include: { customer: true } }, product: { select: imageQuery },
      } } }),
    }));
  });

  it("does not reserve actions or product space for finalized order cards", async () => {
    mocks.orders.mockResolvedValue([{ id: "order-01", quoteId: null, status: "COMPLETED", dueDate: null, customer: null, payments: [], items: [] }]);
    const html = renderToStaticMarkup(await OrdersPage());
    expect(html).toContain("Pedido sin productos");
    expect(html).toContain("0 unidades");
    expect(html).not.toContain('aria-label="Acciones de PED-ORDER-01"');
    expect(html).not.toContain("min-h-24");
    expect(html).not.toContain("mt-auto");
    expect(html).not.toContain("auto-rows-fr");
  });

  it.each(["QUEUED", "PRINTING"])("right-aligns quick actions for %s cards without exposing destructive actions", async status => {
    mocks.jobs.mockResolvedValue([{ id: "job-01", status, createdAt: new Date("2026-11-12"), quantity: 1, estimatedMinutes: 10, printer: null, orderItem: { description: "Pieza", product: null, order: { id: "order-01", status: "IN_PRODUCTION", quoteId: null, customer: null } } }]);
    const html = renderToStaticMarkup(await ProductionPage());
    expect(html).toContain('<footer class="mt-3 flex justify-end border-t border-line pt-3">');
    if (status === "QUEUED") {
      expect(html).toContain("Iniciar impresión");
      expect(html).toMatch(/<button\b(?=[^>]*name="status")(?=[^>]*value="PRINTING")[^>]*>/);
    } else {
      expect(html).toMatch(/<button\b(?=[^>]*name="status")(?=[^>]*value="PAUSED")[^>]*>/);
      expect(html).toMatch(/<button\b(?=[^>]*name="status")(?=[^>]*value="COMPLETED")[^>]*>/);
    }
    expect(html).not.toMatch(/<button\b(?=[^>]*name="status")(?=[^>]*value="FAILED")[^>]*>/);
    expect(html).not.toMatch(/<button\b(?=[^>]*name="status")(?=[^>]*value="CANCELLED")[^>]*>/);
    expect(html).not.toContain('select name="status"');
  });

  it("scopes scheduling to the linked order and opens its form", async () => {
    const id = "12345678-1234-1234-1234-123456789abc";
    const html = renderToStaticMarkup(await ProductionPage({ searchParams: Promise.resolve({ pedido: id }) }));
    expect(mocks.items).toHaveBeenCalledWith(expect.objectContaining({ where: { order: { id, businessId: "business", status: { in: ["CONFIRMED", "IN_PRODUCTION"] } } } }));
    expect(html).toContain('id="programar-trabajo" open=""');
  });
});

describe("operation detail pages", () => {
  const id = "12345678-1234-1234-1234-123456789abc";
  it("shows all order items, amounts, notes and delivery action", async () => {
    mocks.order.mockResolvedValue({ id, status: "READY", quoteId: "abcdef12-3456", customer: { name: "Cliente" }, createdAt: new Date("2026-11-12"), dueDate: null, notes: "Entregar por la tarde", payments: [], items: [{ id: "item-01", quantity: 2, description: "Pieza", unitPrice: new Prisma.Decimal(100), product, productionJobs: [{ id: "job-01", status: "COMPLETED", quantity: 2 }] }, { id: "item-02", quantity: 1, description: "Producto sin foto", unitPrice: new Prisma.Decimal(50), product: null, productionJobs: [{ id: "job-02", status: "COMPLETED", quantity: 1 }] }] });
    const html = renderToStaticMarkup(await OrderDetailPage({ params: Promise.resolve({ id }) }));
    expect(mocks.auth).toHaveBeenCalled();
    expect(mocks.order).toHaveBeenCalledWith(expect.objectContaining({ where: { id, businessId: "business" } }));
    expect(html).toContain("Registrar entrega");
    expect(html).toContain("Cancelar pedido");
    expect(html).toContain("Entregar por la tarde");
    expect(html).toContain('href="/produccion/job-01"');
    expect(html).toContain('href="/cotizaciones/abcdef12-3456"');
    expect(html).toMatch(/Cotización:<\/span><a\b/);
    expect(html).toContain('aria-label="Sin foto: Producto sin foto"');
    expect(html).toContain("Pagado");
    expect(html).not.toContain('select name="status"');
  });
  it("shows production details and all contextual actions", async () => {
    mocks.job.mockResolvedValue({ id, status: "PRINTING", createdAt: new Date("2026-11-12"), startedAt: new Date("2026-11-12"), completedAt: null, quantity: 2, estimatedMinutes: 10, actualMinutes: null, printer: { name: "Impresora 1" }, orderItem: { description: "Pieza", product, order: { id: "order-01", status: "IN_PRODUCTION", quoteId: "abcdef12-3456", customer: null } } });
    const html = renderToStaticMarkup(await ProductionDetailPage({ params: Promise.resolve({ id }) }));
    expect(mocks.auth).toHaveBeenCalled();
    expect(mocks.job).toHaveBeenCalledWith(expect.objectContaining({ where: { id, orderItem: { order: { businessId: "business" } } } }));
    for (const label of ["Pausar", "Completar", "Registrar fallo", "Cancelar trabajo", "Impresora 1"]) expect(html).toContain(label);
    expect(html).toContain('href="/pedidos/order-01"');
    expect(html).toContain('href="/cotizaciones/abcdef12-3456"');
    expect(html).toMatch(/Pedido:<\/span><a\b/);
    expect(html).toMatch(/<a\b[^>]*href="\/pedidos\/order-01"[^>]*><svg\b[^>]*width="16"[^>]*class="lucide lucide-package"[^>]*aria-hidden="true"/);
    expect(html).toMatch(/Cotización:<\/span><a\b/);
    expect(html).not.toContain('select name="status"');
  });
  it.each([OrderDetailPage, ProductionDetailPage])("returns not found for malformed or unavailable records", async page => {
    await expect(page({ params: Promise.resolve({ id: "invalid" }) })).rejects.toThrow("NEXT_HTTP_ERROR_FALLBACK;404");
    expect(mocks.order).not.toHaveBeenCalled();
    expect(mocks.job).not.toHaveBeenCalled();
    await expect(page({ params: Promise.resolve({ id }) })).rejects.toThrow("NEXT_HTTP_ERROR_FALLBACK;404");
  });
});
