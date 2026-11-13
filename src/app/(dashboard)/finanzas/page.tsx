import type { Metadata } from "next";
import Link from "next/link";
import { getPrisma } from "@/db/client";
import { requirePrimaryBusiness } from "@/db/primary-business";
import { formatMoney, shortId } from "@/domain/operations/format";
import { requireAuthenticatedUser } from "@/lib/auth/require-authenticated-user";
import { addExpense } from "./actions";
import { PaymentForm } from "./payment-form";
import { FormField } from "../_components/form-field";
import { SubmitButton } from "../_components/submit-button";
import { financeFilters, historyHref, historyPageSize, type FinanceSearch } from "@/domain/operations/finance-history";
import { paymentOrder } from "@/lib/operations/payment-order";

export const metadata: Metadata={title:"Finanzas"};
const input="h-12 w-full rounded-xl border border-line bg-surface px-3 text-base font-normal";

type Filters = ReturnType<typeof financeFilters>;

function PeriodFilter({ filters, timezone }: { filters: Filters; timezone: string }) {
  return <section aria-labelledby="finance-period-title" className="surface-card p-5 sm:p-6">
    <h3 id="finance-period-title" className="font-semibold">Período del historial y resumen</h3>
    <p className="mt-2 text-sm text-muted">Fechas inclusivas en la zona horaria del negocio: {timezone}. Sin fechas, se muestra todo el historial.</p>
    <form action="/finanzas" method="get" className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_auto_auto] lg:items-end">
      <FormField label="Desde"><input name="from" type="date" defaultValue={filters.from} className={input} /></FormField>
      <FormField label="Hasta"><input name="to" type="date" defaultValue={filters.to} className={input} /></FormField>
      <button type="submit" className="min-h-12 rounded-xl bg-brand-700 px-5 py-3 text-sm font-semibold text-white">Aplicar período</button>
      <Link href="/finanzas" className="inline-flex min-h-12 items-center justify-center rounded-xl border border-line px-4 text-sm font-semibold">Ver todo</Link>
    </form>
  </section>;
}

function HistoryPagination({ kind, page, pages, count, filters, paymentsPage, expensesPage }: {
  kind: "payments" | "expenses"; page: number; pages: number; count: number; filters: Filters; paymentsPage: number; expensesPage: number;
}) {
  const anchor = kind === "payments" ? "cobros" : "gastos";
  const href = (target: number) => historyHref(filters, kind === "payments" ? target : paymentsPage, kind === "expenses" ? target : expensesPage, anchor);
  return <nav aria-label={`Paginación de ${anchor}`} className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4 text-sm">
    <p className="text-muted">{count} registros · Página {page} de {pages}</p>
    <div className="flex gap-2">{page > 1 && <Link href={href(page - 1)} className="inline-flex min-h-11 items-center rounded-xl border border-line px-3">Anterior</Link>}{page < pages && <Link href={href(page + 1)} className="inline-flex min-h-11 items-center rounded-xl border border-line px-3">Siguiente</Link>}</div>
  </nav>;
}

export default async function FinancePage({ searchParams }: { searchParams: Promise<FinanceSearch> }) {
  await requireAuthenticatedUser();
  const business = await requirePrimaryBusiness();
  const filters = financeFilters(await searchParams, business.timezone);
  const header = <header><p className="section-kicker">Movimientos de caja</p><h2 className="mt-2 text-3xl font-semibold">Finanzas</h2></header>;
  if (filters.error) return <div className="mx-auto max-w-7xl space-y-6 px-5 py-8 md:px-8">{header}<PeriodFilter filters={filters} timezone={business.timezone} /><p role="alert" className="surface-card p-5 text-sm text-red-700">{filters.error} Corrige el período o selecciona «Ver todo».</p></div>;

  const prisma = getPrisma();
  const paymentWhere = { order: { businessId: business.id }, ...(filters.dates ? { paidAt: filters.dates } : {}) };
  const expenseWhere = { businessId: business.id, ...(filters.dates ? { occurredAt: filters.dates } : {}) };
  const [orders, paymentCount, expenseCount, incomeTotal, expenseTotal] = await Promise.all([
    prisma.order.findMany({ where: { businessId: business.id, status: { not: "CANCELLED" } }, include: { customer: true, items: true, payments: true }, orderBy: { createdAt: "desc" } }),
    prisma.payment.count({ where: paymentWhere }),
    prisma.expense.count({ where: expenseWhere }),
    prisma.payment.aggregate({ where: paymentWhere, _sum: { amount: true } }),
    prisma.expense.aggregate({ where: expenseWhere, _sum: { amount: true } }),
  ]);
  const paymentPages = Math.max(1, Math.ceil(paymentCount / historyPageSize));
  const expensePages = Math.max(1, Math.ceil(expenseCount / historyPageSize));
  const paymentsPage = Math.min(filters.paymentsPage, paymentPages);
  const expensesPage = Math.min(filters.expensesPage, expensePages);
  const [payments, expenses] = await Promise.all([
    prisma.payment.findMany({ where: paymentWhere, include: { order: { include: { customer: true } } }, orderBy: [{ paidAt: "desc" }, { id: "desc" }], skip: (paymentsPage - 1) * historyPageSize, take: historyPageSize }),
    prisma.expense.findMany({ where: expenseWhere, orderBy: [{ occurredAt: "desc" }, { id: "desc" }], skip: (expensesPage - 1) * historyPageSize, take: historyPageSize }),
  ]);
  const income = Number(incomeTotal._sum.amount ?? 0);
  const spending = Number(expenseTotal._sum.amount ?? 0);
  const collectionOrders = orders.map(order => paymentOrder(order, business.currencyCode)).filter(order => Number(order.balance) > 0);
  const date = (value: Date) => new Intl.DateTimeFormat(business.locale, { dateStyle: "medium", timeStyle: "short", timeZone: business.timezone }).format(value);
  const pagination = { filters, paymentsPage, expensesPage };
  return <div className="mx-auto max-w-7xl space-y-8 px-5 py-8 md:px-8 lg:px-10 lg:py-10">
    {header}
    <PeriodFilter filters={filters} timezone={business.timezone} />
    <section aria-labelledby="cash-summary-title" className="space-y-4">
      <h3 id="cash-summary-title" className="font-semibold">{filters.from || filters.to ? `Período: ${filters.from || "Inicio del historial"} → ${filters.to || "Sin fecha final"}` : "Todo el historial · Caja acumulada"}</h3>
      <div className="grid gap-4 sm:grid-cols-3">{[
        { label: "Cobros registrados", value: income, tone: "text-emerald-700" },
        { label: "Gastos registrados", value: spending, tone: "text-red-600" },
        { label: "Balance de caja", value: income - spending, tone: "text-ink" },
      ].map(item => <article key={item.label} className="surface-card p-5"><p className="text-sm text-muted">{item.label}</p><p className={`mt-3 text-2xl font-bold ${item.tone}`}>{formatMoney(item.value, business.currencyCode)}</p></article>)}</div>
      <p className="text-sm text-muted">El balance de caja es cobros menos gastos registrados en el período. No equivale a utilidad ni rentabilidad y no incluye saldos pendientes de cobro.</p>
    </section>
    <div className="grid gap-6 xl:grid-cols-2">
      <section className="surface-card p-6"><h3 className="section-title">Registrar cobro</h3><p className="mt-2 text-sm text-muted">Pedidos con saldo pendiente, independientemente del período consultado. También puedes cobrar desde el detalle del pedido.</p><PaymentForm currency={business.currencyCode} initialRequestId={crypto.randomUUID()} orders={collectionOrders} /></section>
      <section className="surface-card p-6"><h3 className="section-title">Registrar gasto</h3><form action={addExpense} className="mt-5 grid gap-4"><FormField label="Categoría"><input name="category" required maxLength={80} placeholder="Ej. Mantenimiento" className={input} /></FormField><FormField label="Descripción"><input name="description" required maxLength={200} className={input} /></FormField><FormField label={`Importe (${business.currencyCode})`}><input name="amount" type="number" inputMode="decimal" min="0.01" step="0.01" required className={input} /></FormField><SubmitButton>Registrar gasto</SubmitButton></form></section>
    </div>
    <div className="grid items-start gap-6 xl:grid-cols-2">
      <section id="cobros" aria-labelledby="payments-title" className="surface-card min-w-0 scroll-mt-6 p-5 sm:p-6"><h3 id="payments-title" className="section-title">Historial de cobros</h3>
        {payments.length ? <ul className="mt-4 divide-y divide-line">{payments.map(payment => <li key={payment.id} className="flex flex-wrap justify-between gap-3 py-4 text-sm"><div className="min-w-0"><Link href={`/pedidos/${payment.orderId}`} className="font-semibold text-brand-700 underline underline-offset-4">PED-{shortId(payment.orderId)} · {payment.order.customer?.name || "Sin cliente"}</Link><p className="mt-1 text-xs text-muted"><time dateTime={payment.paidAt.toISOString()}>{date(payment.paidAt)}</time></p>{payment.note && <p className="mt-2 whitespace-pre-wrap break-words text-muted">{payment.note}</p>}</div><strong className="text-emerald-700">{formatMoney(payment.amount.toString(), business.currencyCode)}</strong></li>)}</ul> : <p className="mt-4 text-sm text-muted">No hay cobros registrados en este período.</p>}
        <HistoryPagination {...pagination} kind="payments" page={paymentsPage} pages={paymentPages} count={paymentCount} />
      </section>
      <section id="gastos" aria-labelledby="expenses-title" className="surface-card min-w-0 scroll-mt-6 p-5 sm:p-6"><h3 id="expenses-title" className="section-title">Historial de gastos</h3>
        {expenses.length ? <ul className="mt-4 divide-y divide-line">{expenses.map(expense => <li key={expense.id} className="flex flex-wrap justify-between gap-3 py-4 text-sm"><div className="min-w-0"><p className="break-words font-semibold">{expense.description}</p><p className="mt-1 break-words text-xs text-muted">{expense.category}</p><p className="mt-1 text-xs text-muted"><time dateTime={expense.occurredAt.toISOString()}>{date(expense.occurredAt)}</time></p></div><strong className="text-red-600">{formatMoney(expense.amount.toString(), business.currencyCode)}</strong></li>)}</ul> : <p className="mt-4 text-sm text-muted">No hay gastos registrados en este período.</p>}
        <HistoryPagination {...pagination} kind="expenses" page={expensesPage} pages={expensePages} count={expenseCount} />
      </section>
    </div>
  </div>;
}
