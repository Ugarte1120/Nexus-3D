import { beforeEach, describe, expect, it, vi } from "vitest";
import { Prisma } from "@/generated/prisma/client";
import { revalidatePath } from "next/cache";

const mocks = vi.hoisted(() => ({
  transaction: vi.fn(), auth: vi.fn(),
  tx: {
    $queryRaw: vi.fn(),
    payment: { findUnique: vi.fn(), create: vi.fn() },
    order: { findFirst: vi.fn(), create: vi.fn(), update: vi.fn() },
    orderItem: { findFirst: vi.fn(), findMany: vi.fn() },
    printer: { findFirst: vi.fn() },
    productionJob: { findUnique: vi.fn(), findFirst: vi.fn(), aggregate: vi.fn(), create: vi.fn(), update: vi.fn() },
    inventoryMovement: { aggregate: vi.fn(), create: vi.fn() },
    material: { findFirst: vi.fn() },
    quote: { findFirst: vi.fn(), create: vi.fn(), update: vi.fn() },
    quoteRequest: { findFirst: vi.fn(), update: vi.fn() },
    customer: { findFirst: vi.fn(), create: vi.fn() },
  },
}));
vi.mock("@/db/client", () => ({ getPrisma: () => ({ $transaction: mocks.transaction }) }));
vi.mock("@/db/primary-business", () => ({ requirePrimaryBusiness: async () => ({ id: "business" }) }));
vi.mock("@/lib/auth/require-authenticated-user", () => ({ requireAuthenticatedUser: mocks.auth }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

import { addPayment } from "@/app/(dashboard)/finanzas/actions";
import { submitPayment } from "@/app/(dashboard)/finanzas/payment-action";
import { createProductionJob, updateProductionStatus } from "@/app/(dashboard)/produccion/actions";
import { addInventoryMovement } from "@/app/(dashboard)/inventario/actions";
import { updateOrderStatus } from "@/app/(dashboard)/pedidos/actions";
import { convertQuoteRequest, convertQuoteToOrder, updateQuoteRequestStatus } from "@/app/(dashboard)/cotizaciones/actions";

const requestId = "00000000-0000-4000-8000-000000000001";
const decimal = (value: string | number) => new Prisma.Decimal(value);
function form(values: Record<string, string>) {
  const data = new FormData();
  Object.entries(values).forEach(([key, value]) => data.set(key, value));
  return data;
}
const paymentForm = (extra: Record<string, string> = {}) => form({ requestId, orderId: "order", amount: "60", ...extra });
const jobForm = () => form({ requestId, orderItemId: "item", printerId: "printer", quantity: "1" });
const statusForm = (status: string) => form({ jobId: "job", status });
const freshJob = () => ({
  id: "job", status: "PRINTING", quantity: 2, startedAt: new Date(),
  orderItem: { orderId: "order", order: { status: "IN_PRODUCTION" },
    product: { materials: [{ materialId: "material", quantity: decimal("0.1") }] } },
});

beforeEach(() => {
  vi.resetAllMocks();
  // Model the mutual exclusion provided by the real business-row lock.
  // The migration tests separately exercise real PostgreSQL constraints.
  let queue: Promise<unknown> = Promise.resolve();
  mocks.transaction.mockImplementation(work => {
    const result = queue.then(() => work(mocks.tx));
    queue = result.catch(() => undefined);
    return result;
  });
  mocks.tx.$queryRaw.mockResolvedValue([{ id: "business" }]);
  mocks.tx.payment.findUnique.mockResolvedValue(null);
  mocks.tx.order.findFirst.mockResolvedValue({ id: "order", status: "CONFIRMED", items: [{ unitPrice: decimal(100), quantity: 1 }], payments: [] });
  mocks.tx.productionJob.findUnique.mockResolvedValue(null);
  mocks.tx.orderItem.findFirst.mockResolvedValue({ id: "item", orderId: "order", quantity: 1, product: { machineMinutes: 10 } });
  mocks.tx.printer.findFirst.mockResolvedValue({ id: "printer" });
  mocks.tx.productionJob.aggregate.mockResolvedValue({ _sum: { quantity: 0 } });
  mocks.tx.productionJob.findFirst.mockResolvedValue(freshJob());
  mocks.tx.inventoryMovement.aggregate.mockResolvedValue({ _sum: { quantityDelta: decimal(1) } });
  mocks.tx.orderItem.findMany.mockResolvedValue([{ quantity: 2, productionJobs: [{ quantity: 2 }] }]);
  mocks.tx.material.findFirst.mockResolvedValue({ id: "material" });
});

describe("serialized, idempotent payments", () => {
  it("returns overpayment feedback to the form without inserting a payment", async () => {
    await expect(submitPayment({}, paymentForm({ amount: "101" }))).resolves.toEqual({ status: "error", message: "El cobro supera el saldo pendiente del pedido." });
    expect(mocks.tx.payment.create).not.toHaveBeenCalled();
  });
  it("does not mutate if the business lock cannot find the business", async () => {
    mocks.tx.$queryRaw.mockResolvedValue([]);
    await expect(addPayment(paymentForm())).rejects.toThrow("Business not found");
    expect(mocks.tx.payment.create).not.toHaveBeenCalled();
  });
  it("checks and writes under the shared READ COMMITTED business lock", async () => {
    await addPayment(paymentForm());
    expect(mocks.transaction).toHaveBeenCalledWith(expect.any(Function), expect.objectContaining({ isolationLevel: "ReadCommitted" }));
    expect(mocks.tx.$queryRaw.mock.calls[0][0].join("")).toContain("FOR UPDATE");
    expect(mocks.tx.$queryRaw.mock.invocationCallOrder[0]).toBeLessThan(mocks.tx.order.findFirst.mock.invocationCallOrder[0]);
    expect(mocks.tx.payment.create).toHaveBeenCalledWith({ data: { orderId: "order", requestId, amount: "60", note: null } });
    expect(revalidatePath).toHaveBeenCalledWith("/pedidos");
    expect(revalidatePath).toHaveBeenCalledWith("/pedidos/order");
  });
  it("rejects a simultaneous second payment against the committed balance", async () => {
    const payments: { amount: Prisma.Decimal }[] = [];
    mocks.tx.order.findFirst.mockImplementation(async () => ({ status: "CONFIRMED", items: [{ unitPrice: decimal(100), quantity: 1 }], payments }));
    mocks.tx.payment.create.mockImplementation(async () => { payments.push({ amount: decimal(60) }); });
    const results = await Promise.allSettled([
      addPayment(paymentForm()),
      addPayment(paymentForm({ requestId: "00000000-0000-4000-8000-000000000002" })),
    ]);
    expect(results.map(result => result.status)).toEqual(["fulfilled", "rejected"]);
    expect(payments).toHaveLength(1);
  });
  it("acknowledges identical retries without inserting another payment", async () => {
    mocks.tx.payment.findUnique.mockResolvedValue({ orderId: "order", order: { businessId: "business" }, amount: decimal(60), note: null });
    await addPayment(paymentForm());
    expect(mocks.tx.payment.create).not.toHaveBeenCalled();
  });
  it("rejects a reused key with different data", async () => {
    mocks.tx.payment.findUnique.mockResolvedValue({ orderId: "other", order: { businessId: "business" }, amount: decimal(60), note: null });
    await expect(addPayment(paymentForm())).rejects.toThrow("otros datos");
  });
  it("uses exact decimals for the final outstanding cents", async () => {
    mocks.tx.order.findFirst.mockResolvedValue({ status: "CONFIRMED", items: [{ unitPrice: decimal("0.3"), quantity: 1 }], payments: [{ amount: decimal("0.1") }] });
    await addPayment(paymentForm({ amount: "0.20" }));
    expect(mocks.tx.payment.create).toHaveBeenCalled();
    await expect(addPayment(paymentForm({ amount: "0.201" }))).rejects.toThrow("decimal places");
  });
  it("rejects missing idempotency keys and cancelled orders", async () => {
    await expect(addPayment(paymentForm({ requestId: "" }))).rejects.toThrow("required");
    mocks.tx.order.findFirst.mockResolvedValue({ status: "CANCELLED" });
    await expect(addPayment(paymentForm())).rejects.toThrow("cancelado");
    expect(mocks.tx.payment.create).not.toHaveBeenCalled();
  });
});

describe("production scheduling and terminal states", () => {
  it("does not schedule more units than ordered under competing submissions", async () => {
    let scheduled = 0;
    mocks.tx.productionJob.aggregate.mockImplementation(async () => ({ _sum: { quantity: scheduled } }));
    mocks.tx.productionJob.create.mockImplementation(async () => { scheduled++; });
    const other = jobForm(); other.set("requestId", "00000000-0000-4000-8000-000000000002");
    const results = await Promise.allSettled([createProductionJob(jobForm()), createProductionJob(other)]);
    expect(results.map(result => result.status)).toEqual(["fulfilled", "rejected"]);
    expect(scheduled).toBe(1);
  });
  it("makes retries of scheduling the same job a no-op", async () => {
    mocks.tx.productionJob.findUnique.mockResolvedValue({ orderItemId: "item", printerId: "printer", quantity: 1, orderItem: { order: { businessId: "business" } } });
    await createProductionJob(jobForm());
    expect(mocks.tx.productionJob.create).not.toHaveBeenCalled();
  });
  it("rejects forged/unavailable printer and order-item selections", async () => {
    mocks.tx.printer.findFirst.mockResolvedValue(null);
    await expect(createProductionJob(jobForm())).rejects.toThrow("not found");
    expect(mocks.tx.orderItem.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ order: { businessId: "business", status: { in: ["CONFIRMED", "IN_PRODUCTION"] } } }) }));
  });
  it.each(["COMPLETED", "FAILED", "CANCELLED"])("does not reopen a %s job", async status => {
    mocks.tx.productionJob.findFirst.mockResolvedValue({ ...freshJob(), status });
    await expect(updateProductionStatus(statusForm("PRINTING"))).rejects.toThrow("no está permitida");
    expect(mocks.tx.inventoryMovement.create).not.toHaveBeenCalled();
  });
  it("ignores a repeated completion instead of consuming twice", async () => {
    mocks.tx.productionJob.findFirst.mockResolvedValue({ ...freshJob(), status: "COMPLETED" });
    await updateProductionStatus(statusForm("COMPLETED"));
    expect(mocks.tx.productionJob.update).not.toHaveBeenCalled();
    expect(mocks.tx.inventoryMovement.create).not.toHaveBeenCalled();
  });
  it("consumes exact quantities and marks a fully produced order ready", async () => {
    await updateProductionStatus(statusForm("COMPLETED"));
    expect(revalidatePath).toHaveBeenCalledWith("/(dashboard)", "layout");
    expect(mocks.tx.inventoryMovement.create.mock.calls[0][0].data.quantityDelta.toString()).toBe("-0.2");
    expect(mocks.tx.order.update).toHaveBeenCalledWith({ where: { id: "order" }, data: { status: "READY" } });
  });
  it("rejects insufficient stock and keeps all writes in one transaction", async () => {
    mocks.tx.inventoryMovement.aggregate.mockResolvedValue({ _sum: { quantityDelta: decimal("0.199") } });
    await expect(updateProductionStatus(statusForm("COMPLETED"))).rejects.toThrow("material suficiente");
    expect(mocks.tx.inventoryMovement.create).not.toHaveBeenCalled();
    expect(mocks.transaction).toHaveBeenCalledTimes(1);
  });
  it("does not change jobs from another business or finalized orders", async () => {
    mocks.tx.productionJob.findFirst.mockResolvedValue(null);
    await expect(updateProductionStatus(statusForm("COMPLETED"))).rejects.toThrow("not found");
    expect(mocks.tx.productionJob.findFirst.mock.calls[0][0].where.orderItem.order.businessId).toBe("business");
    mocks.tx.productionJob.findFirst.mockResolvedValue({ ...freshJob(), orderItem: { ...freshJob().orderItem, order: { status: "CANCELLED" } } });
    await expect(updateProductionStatus(statusForm("COMPLETED"))).rejects.toThrow("finalizado");
  });
});

describe("manual stock and related order states", () => {
  it("rejects manual withdrawals exceeding stock", async () => {
    await expect(addInventoryMovement(form({ materialId: "material", type: "WASTE", quantity: "2" }))).rejects.toThrow("material suficiente");
    expect(mocks.tx.inventoryMovement.create).not.toHaveBeenCalled();
  });
  it("allows withdrawing the exact stock and rejects sub-storage precision", async () => {
    await addInventoryMovement(form({ materialId: "material", type: "CONSUMPTION", quantity: "1" }));
    expect(revalidatePath).toHaveBeenCalledWith("/(dashboard)", "layout");
    expect(mocks.tx.inventoryMovement.create.mock.calls[0][0].data.quantityDelta).toBe("-1");
    await expect(addInventoryMovement(form({ materialId: "material", type: "WASTE", quantity: "0.0001" }))).rejects.toThrow("decimal places");
  });
  it("does not cancel an order with active jobs", async () => {
    mocks.tx.order.findFirst.mockResolvedValue({ status: "IN_PRODUCTION", items: [{ productionJobs: [{ status: "PRINTING" }] }] });
    await expect(updateOrderStatus(form({ orderId: "order", status: "CANCELLED" }))).rejects.toThrow("Cancela primero");
  });
  it("does not mark an unfinished order ready", async () => {
    mocks.tx.order.findFirst.mockResolvedValue({ status: "IN_PRODUCTION", items: [{ quantity: 2, productionJobs: [{ status: "COMPLETED", quantity: 1 }] }] });
    await expect(updateOrderStatus(form({ orderId: "order", status: "READY" }))).rejects.toThrow("producción pendiente");
  });
  it("does not reopen finalized orders", async () => {
    mocks.tx.order.findFirst.mockResolvedValue({ status: "COMPLETED", items: [] });
    await expect(updateOrderStatus(form({ orderId: "order", status: "CONFIRMED" }))).rejects.toThrow("no pueden reabrirse");
  });
  it("refreshes shared badges immediately when a ready order is delivered", async () => {
    mocks.tx.order.findFirst.mockResolvedValue({ id: "order", status: "READY", items: [
      { quantity: 1, productionJobs: [{ status: "COMPLETED", quantity: 1 }] },
    ] });
    await updateOrderStatus(form({ orderId: "order", status: "COMPLETED" }));
    expect(revalidatePath).toHaveBeenCalledWith("/(dashboard)", "layout");
  });
});

describe("idempotent quote conversion", () => {
  it("refreshes shared badges when a new public request is contacted", async () => {
    mocks.tx.quoteRequest.findFirst.mockResolvedValue({ id: "request", status: "NEW" });
    await updateQuoteRequestStatus(form({ requestId: "request", status: "CONTACTED" }));
    expect(revalidatePath).toHaveBeenCalledWith("/(dashboard)", "layout");
  });
  it("does not convert an already-converted public request twice", async () => {
    mocks.tx.quoteRequest.findFirst.mockResolvedValue({ status: "CONVERTED" });
    await convertQuoteRequest(form({ requestId: "request" }));
    expect(mocks.tx.quote.create).not.toHaveBeenCalled();
  });
  it("does not manually reopen converted requests", async () => {
    mocks.tx.quoteRequest.findFirst.mockResolvedValue({ status: "CONVERTED" });
    await expect(updateQuoteRequestStatus(form({ requestId: "request", status: "NEW" }))).rejects.toThrow("no puede reabrirse");
  });
  it("acknowledges retries of a quote that already has an order", async () => {
    mocks.tx.quote.findFirst.mockResolvedValue({ order: { id: "order" } });
    await convertQuoteToOrder(form({ quoteId: "quote" }));
    expect(mocks.tx.order.create).not.toHaveBeenCalled();
  });
  it("never enters a mutation transaction without authentication", async () => {
    mocks.auth.mockRejectedValue(new Error("Unauthorized"));
    await expect(addPayment(paymentForm())).rejects.toThrow("Unauthorized");
    expect(mocks.transaction).not.toHaveBeenCalled();
  });
});
