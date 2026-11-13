import type { Metadata } from "next";
import { Plus } from "lucide-react";
import { getPrisma } from "@/db/client";
import { requirePrimaryBusiness } from "@/db/primary-business";
import { shortId } from "@/domain/operations/format";
import { closedOrderStatuses, orderLabels } from "@/domain/operations/status-actions";
import { orderInclude } from "@/lib/operations/queries";
import { requireAuthenticatedUser } from "@/lib/auth/require-authenticated-user";
import { FormField } from "../_components/form-field";
import { SubmitButton } from "../_components/submit-button";
import { OperationsInbox } from "../_components/operations-inbox";
import { OrderCard } from "../_components/operation-cards";
import { createOrder } from "./actions";
import { operationsInboxKey } from "@/domain/operations/inbox-state";

export const metadata: Metadata = { title: "Pedidos" };
const input = "h-12 w-full rounded-xl border border-line bg-surface px-3 text-base font-normal";

export default async function OrdersPage() {
  const actor = await requireAuthenticatedUser();
  const business = await requirePrimaryBusiness();
  const inboxKey = operationsInboxKey("orders", business.id, actor.sub);
  const prisma = getPrisma();
  const [customers, products, orders] = await Promise.all([
    prisma.customer.findMany({ where: { businessId: business.id }, orderBy: { name: "asc" } }),
    prisma.product.findMany({ where: { businessId: business.id, isActive: true }, orderBy: { name: "asc" } }),
    prisma.order.findMany({ where: { businessId: business.id }, include: orderInclude, orderBy: { createdAt: "desc" } }),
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
    <OperationsInbox key={inboxKey} storageKey={inboxKey} labels={orderLabels} closedStatuses={closedOrderStatuses} emptyMessage="Crea el primer pedido cuando tengas un cliente y un producto." rows={orders.map(order => ({
      id: order.id, status: order.status,
      search: `${order.id} ${shortId(order.id)} ${order.quoteId ? `COT-${shortId(order.quoteId)}` : "Pedido directo"} ${order.customer?.name ?? ""} ${order.items.map(item => item.description).join(" ")}`,
      content: <OrderCard order={order} currency={business.currencyCode} />,
    }))} />
  </div>;
}
