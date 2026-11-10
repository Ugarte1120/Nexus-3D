import type { Metadata } from "next";
import { Plus } from "lucide-react";
import { getPrisma } from "@/db/client";
import { requirePrimaryBusiness } from "@/db/primary-business";
import { formatMoney, shortId } from "@/domain/operations/format";
import { requireAuthenticatedUser } from "@/lib/auth/require-authenticated-user";
import { FormField } from "../_components/form-field";
import { SubmitButton } from "../_components/submit-button";
import { RecordBrowser } from "../_components/record-browser";
import { createOrder, updateOrderStatus } from "./actions";

export const metadata: Metadata = { title: "Pedidos" };
const input = "h-12 w-full rounded-xl border border-line bg-surface px-3 text-base font-normal";
const labels = { PENDING: "Pendiente", CONFIRMED: "Confirmado", IN_PRODUCTION: "En producción", READY: "Listo", COMPLETED: "Completado", CANCELLED: "Cancelado" } as const;

export default async function OrdersPage() {
  await requireAuthenticatedUser();
  const business = await requirePrimaryBusiness();
  const prisma = getPrisma();
  const [customers, products, orders] = await Promise.all([
    prisma.customer.findMany({ where: { businessId: business.id }, orderBy: { name: "asc" } }),
    prisma.product.findMany({ where: { businessId: business.id, isActive: true }, orderBy: { name: "asc" } }),
    prisma.order.findMany({ where: { businessId: business.id }, include: { customer: true, items: true, payments: true }, orderBy: { createdAt: "desc" } }),
  ]);
  return <div className="mx-auto max-w-7xl space-y-6 px-5 py-8 md:px-8 lg:px-10 lg:py-10">
    <header><p className="section-kicker">De la idea a la entrega</p><h2 className="mt-2 text-3xl font-semibold">Pedidos</h2><p className="mt-2 text-sm text-muted">Consulta avances, pagos y próximos pasos.</p></header>
    <details className="surface-card group overflow-hidden">
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 px-5 py-4 font-semibold [&::-webkit-details-marker]:hidden"><Plus aria-hidden="true" className="size-5 text-brand-700 transition group-open:rotate-45" />Nuevo pedido<span className="ml-auto text-xs font-normal text-muted">Pedido directo</span></summary>
      <div className="border-t border-line p-4 sm:p-6">
        {(!customers.length || !products.length) && <p className="mb-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">Primero registra un cliente en Cotizaciones y un producto en Catálogo.</p>}
        <form action={createOrder} className="grid gap-4 md:grid-cols-2">
          <FormField label="Cliente"><select name="customerId" required defaultValue="" className={input}><option value="" disabled>Selecciona un cliente</option>{customers.map(customer => <option key={customer.id} value={customer.id}>{customer.name}</option>)}</select></FormField>
          <FormField label="Producto"><select name="productId" required defaultValue="" className={input}><option value="" disabled>Selecciona un producto</option>{products.map(product => <option key={product.id} value={product.id}>{product.name}</option>)}</select></FormField>
          <FormField label="Cantidad de unidades"><input name="quantity" type="number" inputMode="numeric" min="1" step="1" defaultValue="1" required className={input} /></FormField>
          <FormField label="Fecha de entrega (opcional)"><input name="dueDate" type="date" className={input} /></FormField>
          <FormField label="Notas (opcional)" className="md:col-span-2"><textarea name="notes" rows={3} className={`${input} h-auto py-3`} /></FormField>
          <div className="md:col-span-2"><SubmitButton disabled={!customers.length || !products.length}>Crear pedido</SubmitButton></div>
        </form>
      </div>
    </details>
    <RecordBrowser statuses={labels} emptyMessage="No hay pedidos registrados. Crea el primero cuando tengas un cliente y un producto." records={orders.map(order => {
      const total = order.items.reduce((sum, item) => sum + Number(item.unitPrice) * item.quantity, 0);
      const paid = order.payments.reduce((sum, payment) => sum + Number(payment.amount), 0);
      return { id: order.id, status: order.status, search: `${order.id} ${shortId(order.id)} ${order.customer?.name ?? ""} ${order.items.map(item => item.description).join(" ")}`, content: <article className="surface-card p-4 sm:p-6">
        <div className="flex items-center justify-between gap-3"><p className="text-xs font-bold text-brand-700">PED-{shortId(order.id)}</p><span className="rounded-full bg-brand-50 px-3 py-1.5 text-xs font-semibold text-brand-800">{labels[order.status]}</span></div>
        <h3 className="mt-3 text-lg font-semibold">{order.customer?.name || "Sin cliente"}</h3>
        <p className="mt-1 text-sm leading-6 text-muted">{order.items.map(item => `${item.quantity} × ${item.description}`).join(", ")}</p>
        {order.dueDate && <p className="mt-2 text-xs text-muted">Entrega: {new Intl.DateTimeFormat("es", { dateStyle: "medium", timeZone: "UTC" }).format(order.dueDate)}</p>}
        <dl className="mt-4 grid grid-cols-3 gap-3 rounded-xl bg-canvas p-3 text-xs text-muted"><div><dt>Total</dt><dd className="mt-1 font-bold text-ink">{formatMoney(total, business.currencyCode)}</dd></div><div><dt>Pagado</dt><dd className="mt-1 font-bold text-ink">{formatMoney(paid, business.currencyCode)}</dd></div><div><dt>Saldo</dt><dd className="mt-1 font-bold text-brand-800">{formatMoney(total - paid, business.currencyCode)}</dd></div></dl>
        <details className="mt-4 border-t border-line pt-3"><summary className="cursor-pointer py-1 text-sm font-semibold text-brand-800">Cambiar estado</summary><form action={updateOrderStatus} className="mt-3 grid gap-3 sm:grid-cols-[1fr_auto]"><input type="hidden" name="orderId" value={order.id} /><FormField label="Nuevo estado"><select name="status" defaultValue={order.status} className={input}>{Object.entries(labels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></FormField><div className="self-end"><SubmitButton>Actualizar pedido</SubmitButton></div></form></details>
      </article> };
    })} />
  </div>;
}
