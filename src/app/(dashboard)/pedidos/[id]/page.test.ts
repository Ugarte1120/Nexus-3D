import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Prisma } from "@/generated/prisma/client";

const mocks = vi.hoisted(() => ({ order: vi.fn(), form: vi.fn(), auth: vi.fn() }));
vi.mock("@/db/client", () => ({ getPrisma: () => ({ order: { findFirst: mocks.order } }) }));
vi.mock("@/db/primary-business", () => ({ requirePrimaryBusiness: async () => ({ id: "business", currencyCode: "MXN" }) }));
vi.mock("@/lib/auth/require-authenticated-user", () => ({ requireAuthenticatedUser: mocks.auth }));
vi.mock("next/navigation", () => ({ notFound: () => { throw new Error("Not found"); } }));
vi.mock("../../finanzas/payment-form", () => ({ PaymentForm: (props: unknown) => { mocks.form(props); return null; } }));
vi.mock("../../_components/back-link", () => ({ BackLink: () => null }));
vi.mock("../../_components/operation-cards", () => ({ OperationBadge: () => null, OrderActions: () => null, OrderAmounts: () => null, OrderItems: () => null, operationDate: () => "Fecha" }));
vi.mock("../../_components/operations-card-details", () => ({ QuoteReference: () => null }));
import OrderDetailPage from "./page";

const id = "00000000-0000-4000-8000-000000000001";
const order = () => ({ id, status: "CONFIRMED", createdAt: new Date(), customer: null, items: [{ unitPrice: new Prisma.Decimal(100), quantity: 1 }], payments: [{ id: "payment", paidAt: new Date(), amount: new Prisma.Decimal(40), note: null }] });
const render = async () => renderToStaticMarkup(await OrderDetailPage({ params: Promise.resolve({ id }) }));
beforeEach(() => { vi.resetAllMocks(); mocks.order.mockResolvedValue(order()); });

describe("order contextual collection", () => {
  it("offers collection for only the current business-scoped order and exact balance", async () => {
    expect(await render()).toContain("Registrar cobro");
    expect(mocks.order).toHaveBeenCalledWith(expect.objectContaining({ where: { id, businessId: "business" } }));
    expect(mocks.form).toHaveBeenCalledWith(expect.objectContaining({ initialOrderId: id, orders: [expect.objectContaining({ id, balance: "60.00" })] }));
  });
  it("explains why a cancelled order cannot be charged", async () => {
    mocks.order.mockResolvedValue({ ...order(), status: "CANCELLED" });
    expect(await render()).toContain("No se puede cobrar un pedido cancelado.");
    expect(mocks.form).not.toHaveBeenCalled();
  });
  it("does not offer collection when the order is fully paid", async () => {
    const settled = order(); settled.payments[0].amount = new Prisma.Decimal(100);
    mocks.order.mockResolvedValue(settled);
    expect(await render()).toContain("Este pedido no tiene saldo pendiente.");
    expect(mocks.form).not.toHaveBeenCalled();
  });
  it("does not expose collection for an unavailable order", async () => {
    mocks.order.mockResolvedValue(null);
    await expect(render()).rejects.toThrow("Not found");
    expect(mocks.form).not.toHaveBeenCalled();
  });
});
