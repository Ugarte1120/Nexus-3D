import type { Metadata } from "next";
import { getPrisma } from "@/db/client";
import { requirePrimaryBusiness } from "@/db/primary-business";
import { formatMoney, shortId } from "@/domain/operations/format";
import { requireAuthenticatedUser } from "@/lib/auth/require-authenticated-user";
import { addExpense, addPayment } from "./actions";
import { FormField } from "../_components/form-field";
import { SubmitButton } from "../_components/submit-button";

export const metadata: Metadata={title:"Finanzas"};
const input="h-12 w-full rounded-xl border border-line bg-surface px-3 text-base font-normal";

export default async function FinancePage(){
  await requireAuthenticatedUser();const business=await requirePrimaryBusiness();const prisma=getPrisma();
  const [orders,payments,expenses,incomeTotal,expenseTotal]=await Promise.all([
    prisma.order.findMany({where:{businessId:business.id,status:{not:"CANCELLED"}},include:{customer:true,items:true,payments:true},orderBy:{createdAt:"desc"}}),
    prisma.payment.findMany({where:{order:{businessId:business.id}},include:{order:{include:{customer:true}}},orderBy:{paidAt:"desc"},take:20}),
    prisma.expense.findMany({where:{businessId:business.id},orderBy:{occurredAt:"desc"},take:20}),
    prisma.payment.aggregate({where:{order:{businessId:business.id}},_sum:{amount:true}}),
    prisma.expense.aggregate({where:{businessId:business.id},_sum:{amount:true}}),
  ]);
  const income=Number(incomeTotal._sum.amount??0);const spending=Number(expenseTotal._sum.amount??0);
  return <div className="mx-auto max-w-7xl space-y-8 px-5 py-8 md:px-8 lg:px-10 lg:py-10"><header><p className="section-kicker">Caja y rentabilidad</p><h2 className="mt-2 text-3xl font-semibold">Finanzas</h2></header>
    <section className="grid gap-4 sm:grid-cols-3"><article className="surface-card p-5"><p className="text-sm text-muted">Ingresos</p><p className="mt-3 text-2xl font-bold text-emerald-700">{formatMoney(income,business.currencyCode)}</p></article><article className="surface-card p-5"><p className="text-sm text-muted">Gastos</p><p className="mt-3 text-2xl font-bold text-red-600">{formatMoney(spending,business.currencyCode)}</p></article><article className="surface-card p-5"><p className="text-sm text-muted">Balance</p><p className="mt-3 text-2xl font-bold">{formatMoney(income-spending,business.currencyCode)}</p></article></section>
    <div className="grid gap-6 xl:grid-cols-2"><section className="surface-card p-6"><h3 className="section-title">Registrar cobro</h3><form action={addPayment} className="mt-5 grid gap-4"><input type="hidden" name="requestId" value={crypto.randomUUID()}/><FormField label="Pedido"><select name="orderId" required defaultValue="" className={input}><option value="" disabled>Selecciona un pedido</option>{orders.map(o=>{const total=o.items.reduce((s,i)=>s+Number(i.unitPrice)*i.quantity,0);const paid=o.payments.reduce((s,p)=>s+Number(p.amount),0);return <option key={o.id} value={o.id}>PED-{shortId(o.id)} · {o.customer?.name||"Sin cliente"} · Saldo {formatMoney(total-paid,business.currencyCode)}</option>})}</select></FormField><FormField label={`Importe (${business.currencyCode})`}><input name="amount" type="number" inputMode="decimal" min="0.01" step="0.01" required className={input}/></FormField><FormField label="Referencia o nota (opcional)"><input name="note" className={input}/></FormField><SubmitButton disabled={!orders.length}>Registrar cobro</SubmitButton></form></section>
      <section className="surface-card p-6"><h3 className="section-title">Registrar gasto</h3><form action={addExpense} className="mt-5 grid gap-4"><FormField label="Categoría"><input name="category" required maxLength={80} placeholder="Ej. Mantenimiento" className={input}/></FormField><FormField label="Descripción"><input name="description" required maxLength={200} className={input}/></FormField><FormField label={`Importe (${business.currencyCode})`}><input name="amount" type="number" inputMode="decimal" min="0.01" step="0.01" required className={input}/></FormField><SubmitButton>Registrar gasto</SubmitButton></form></section></div>
    <div className="grid gap-6 xl:grid-cols-2"><section className="surface-card p-6"><h3 className="section-title">Últimos cobros</h3><div className="mt-4 divide-y divide-line">{payments.map(p=><p key={p.id} className="flex flex-col gap-1 py-3 text-sm sm:flex-row sm:justify-between sm:gap-4"><span>{p.order.customer?.name||`PED-${shortId(p.orderId)}`}</span><strong className="text-emerald-700 sm:shrink-0">{formatMoney(p.amount.toString(),business.currencyCode)}</strong></p>)}</div></section><section className="surface-card p-6"><h3 className="section-title">Últimos gastos</h3><div className="mt-4 divide-y divide-line">{expenses.map(e=><p key={e.id} className="flex flex-col gap-1 py-3 text-sm sm:flex-row sm:justify-between sm:gap-4"><span>{e.description}</span><strong className="text-red-600 sm:shrink-0">{formatMoney(e.amount.toString(),business.currencyCode)}</strong></p>)}</div></section></div>
  </div>;
}
