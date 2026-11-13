import { notFound } from "next/navigation";
import { getPrisma } from "@/db/client";
import { requirePrimaryBusiness } from "@/db/primary-business";
import { requireAuthenticatedUser } from "@/lib/auth/require-authenticated-user";
import { orderInclude } from "@/lib/operations/queries";
import { shortId, formatMoney } from "@/domain/operations/format";
import { orderLabels } from "@/domain/operations/status-actions";
import { BackLink } from "../../_components/back-link";
import { OperationBadge, OrderActions, OrderAmounts, OrderItems, operationDate } from "../../_components/operation-cards";
import { QuoteReference } from "../../_components/operations-card-details";
import { PaymentForm } from "../../finanzas/payment-form";
import { paymentOrder } from "@/lib/operations/payment-order";

export const metadata = { title: "Detalle de pedido" };

export default async function OrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAuthenticatedUser();
  const business = await requirePrimaryBusiness();
  const { id } = await params;
  if (!/^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i.test(id)) notFound();
  const order = await getPrisma().order.findFirst({ where: { id, businessId: business.id }, include: orderInclude });
  if (!order) notFound();
  const collection = paymentOrder(order, business.currencyCode);
  return <div className="mx-auto max-w-7xl space-y-5 px-4 py-5 md:px-8 lg:px-10">
    <BackLink href="/pedidos">Volver a pedidos</BackLink>
    <header className="flex flex-wrap items-start justify-between gap-3"><div><p className="section-kicker">Seguimiento del pedido</p><h2 className="mt-1 text-2xl font-semibold sm:text-3xl">PED-{shortId(order.id)}</h2><p className="mt-2 text-sm text-muted">Creado: {operationDate(order.createdAt)}</p></div><OperationBadge status={order.status} label={orderLabels[order.status]} /></header>
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="min-w-0 space-y-5">
        <section className="surface-card p-4 sm:p-6"><h3 className="text-lg font-semibold">{order.customer?.name || "Sin cliente"}</h3>{order.customer?.email && <p className="mt-1 break-words text-sm text-muted">{order.customer.email}</p>}{order.customer?.phone && <p className="mt-1 text-sm text-muted">{order.customer.phone}</p>}<QuoteReference quoteId={order.quoteId} /><p className="text-sm text-muted">Entrega prevista: {operationDate(order.dueDate)}</p></section>
        <section className="surface-card space-y-4 p-4 sm:p-6"><h3 className="font-semibold">Productos y producción</h3><OrderItems order={order} currency={business.currencyCode} detail /></section>
        {order.notes && <section className="surface-card p-4 sm:p-6"><h3 className="font-semibold">Notas del pedido</h3><p className="mt-3 whitespace-pre-wrap break-words text-sm leading-6 text-muted">{order.notes}</p></section>}
        <section className="surface-card p-4 sm:p-6"><h3 className="font-semibold">Pagos registrados</h3>{order.payments.length ? <ul className="mt-4 space-y-3">{order.payments.map(payment => <li key={payment.id} className="flex flex-wrap justify-between gap-2 border-b border-line pb-3 text-sm"><div><p>{operationDate(payment.paidAt)}</p>{payment.note && <p className="mt-1 whitespace-pre-wrap break-words text-xs text-muted">{payment.note}</p>}</div><p className="font-semibold">{formatMoney(Number(payment.amount), business.currencyCode)}</p></li>)}</ul> : <p className="mt-3 text-sm text-muted">Aún no hay pagos registrados.</p>}</section>
      </div>
      <aside className="surface-card space-y-5 p-4 sm:p-6 lg:sticky lg:top-5"><h3 className="font-semibold">Resumen y acciones</h3><OrderAmounts order={order} currency={business.currencyCode} /><OrderActions order={order} detail />
        <section aria-labelledby="order-payment-title" className="border-t border-line pt-5"><h3 id="order-payment-title" className="font-semibold">Registrar cobro</h3>{order.status === "CANCELLED" ? <p className="mt-3 text-sm text-muted">No se puede cobrar un pedido cancelado.</p> : Number(collection.balance) <= 0 ? <p className="mt-3 text-sm text-muted">Este pedido no tiene saldo pendiente.</p> : <PaymentForm orders={[collection]} currency={business.currencyCode} initialRequestId={crypto.randomUUID()} initialOrderId={order.id} />}</section>
      </aside>
    </div>
  </div>;
}
