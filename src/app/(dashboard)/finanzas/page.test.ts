import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Prisma } from "@/generated/prisma/client";

const mocks = vi.hoisted(() => ({
  orders: vi.fn(), payments: vi.fn(), expenses: vi.fn(), paymentCount: vi.fn(), expenseCount: vi.fn(), income: vi.fn(), spending: vi.fn(), paymentForm: vi.fn(), auth: vi.fn(),
}));
vi.mock("@/db/client", () => ({ getPrisma: () => ({ order: { findMany: mocks.orders }, payment: { findMany: mocks.payments, count: mocks.paymentCount, aggregate: mocks.income }, expense: { findMany: mocks.expenses, count: mocks.expenseCount, aggregate: mocks.spending } }) }));
vi.mock("@/db/primary-business", () => ({ requirePrimaryBusiness: async () => ({ id: "business", currencyCode: "MXN", timezone: "America/Mexico_City", locale: "es-MX" }) }));
vi.mock("@/lib/auth/require-authenticated-user", () => ({ requireAuthenticatedUser: mocks.auth }));
vi.mock("./actions", () => ({ addExpense: vi.fn() }));
vi.mock("./payment-form", () => ({ PaymentForm: (props: unknown) => { mocks.paymentForm(props); return null; } }));
import FinancePage from "./page";

const render = async (search: Record<string, string> = {}) => renderToStaticMarkup(await FinancePage({ searchParams: Promise.resolve(search) }));
beforeEach(() => {
  vi.resetAllMocks();
  mocks.orders.mockResolvedValue([]); mocks.payments.mockResolvedValue([]); mocks.expenses.mockResolvedValue([]);
  mocks.paymentCount.mockResolvedValue(0); mocks.expenseCount.mockResolvedValue(0);
  mocks.income.mockResolvedValue({ _sum: { amount: "100" } }); mocks.spending.mockResolvedValue({ _sum: { amount: "20" } });
});

describe("finance history page", () => {
  it("labels accumulated cash without implying profitability and shows empty states", async () => {
    const html = await render();
    expect(html).toContain("Todo el historial · Caja acumulada");
    expect(html).toContain("No equivale a utilidad ni rentabilidad");
    expect(html).toContain("No hay cobros registrados en este período.");
    expect(html).toContain("No hay gastos registrados en este período.");
    expect(mocks.payments).toHaveBeenCalledWith(expect.objectContaining({ take: 20, skip: 0, orderBy: [{ paidAt: "desc" }, { id: "desc" }] }));
  });
  it("uses the same business-scoped inclusive period for rows, counts and totals", async () => {
    const html = await render({ from: "2026-11-01", to: "2026-11-13" });
    const dates = { gte: new Date("2026-11-01T06:00:00Z"), lt: new Date("2026-11-14T06:00:00Z") };
    const payments = { order: { businessId: "business" }, paidAt: dates };
    const expenses = { businessId: "business", occurredAt: dates };
    for (const mock of [mocks.payments, mocks.paymentCount, mocks.income]) expect(mock).toHaveBeenCalledWith(expect.objectContaining({ where: payments }));
    for (const mock of [mocks.expenses, mocks.expenseCount, mocks.spending]) expect(mock).toHaveBeenCalledWith(expect.objectContaining({ where: expenses }));
    expect(html).toContain("Período: 2026-11-01");
  });
  it("paginates histories independently and preserves filters in links", async () => {
    mocks.paymentCount.mockResolvedValue(65); mocks.expenseCount.mockResolvedValue(42);
    const html = await render({ from: "2026-01-01", paymentsPage: "2", expensesPage: "3" });
    expect(mocks.payments).toHaveBeenCalledWith(expect.objectContaining({ skip: 20 }));
    expect(mocks.expenses).toHaveBeenCalledWith(expect.objectContaining({ skip: 40 }));
    expect(html).toContain('href="/finanzas?from=2026-01-01&amp;paymentsPage=3&amp;expensesPage=3#cobros"');
    expect(html).toContain('href="/finanzas?from=2026-01-01&amp;paymentsPage=2&amp;expensesPage=2#gastos"');
  });
  it("clamps out-of-range pages before querying rows", async () => {
    mocks.paymentCount.mockResolvedValue(21);
    await render({ paymentsPage: "999999", expensesPage: "999999" });
    expect(mocks.payments).toHaveBeenCalledWith(expect.objectContaining({ skip: 20 }));
    expect(mocks.expenses).toHaveBeenCalledWith(expect.objectContaining({ skip: 0 }));
  });
  it("shows invalid period feedback without presenting unfiltered totals", async () => {
    const html = await render({ from: "2026-02-30" });
    expect(html).toContain('role="alert"');
    expect(mocks.income).not.toHaveBeenCalled();
    expect(mocks.payments).not.toHaveBeenCalled();
  });
  it("shows timestamps, expense categories, references and direct order navigation", async () => {
    const timestamp = new Date("2026-11-13T02:00:00Z");
    mocks.payments.mockResolvedValue([{ id: "payment", orderId: "abcdef12", paidAt: timestamp, amount: new Prisma.Decimal(100), note: "Anticipo", order: { customer: { name: "Cliente" } } }]);
    mocks.expenses.mockResolvedValue([{ id: "expense", occurredAt: timestamp, amount: new Prisma.Decimal(20), category: "Mantenimiento", description: "Repuesto" }]);
    const html = await render();
    expect(html).toContain('href="/pedidos/abcdef12"');
    expect(html).toContain('dateTime="2026-11-13T02:00:00.000Z"');
    expect(html).toContain("12 nov 2026");
    expect(html).toContain("Mantenimiento"); expect(html).toContain("Anticipo");
  });
  it("keeps collection options independent of period and removes settled orders", async () => {
    const order = { id: "order", customer: null, items: [{ unitPrice: new Prisma.Decimal(100), quantity: 1 }], payments: [] };
    mocks.orders.mockResolvedValue([order, { ...order, id: "paid", payments: [{ amount: new Prisma.Decimal(100) }] }]);
    await render({ from: "2020-01-01", to: "2020-01-02" });
    expect(mocks.orders).toHaveBeenCalledWith(expect.objectContaining({ where: { businessId: "business", status: { not: "CANCELLED" } } }));
    expect(mocks.paymentForm.mock.calls[0][0].orders).toEqual([expect.objectContaining({ id: "order", balance: "100.00" })]);
  });
  it("authenticates before reading finance records", async () => {
    mocks.auth.mockRejectedValue(new Error("Unauthorized"));
    await expect(render()).rejects.toThrow("Unauthorized");
    expect(mocks.orders).not.toHaveBeenCalled();
  });
});
