import Link from "next/link";
import { ArrowUpRight, Clock3, Printer } from "lucide-react";
import { formatMoney, shortId } from "@/domain/operations/format";
import { closedOrderStatuses, orderLabels, orderStatusActions, productionLabels, productionStatusActions } from "@/domain/operations/status-actions";
import type { OrderRecord, ProductionRecord } from "@/lib/operations/queries";
import { OperationActions } from "./operation-actions";
import { ProductThumbnail } from "./operations-card-details";

export function OperationBadge({ status, label }: { status: string; label: string }) {
  const tone = ["CANCELLED", "FAILED"].includes(status) ? "bg-red-50 text-red-700" : ["READY", "COMPLETED"].includes(status) ? "bg-emerald-100 text-emerald-800" : ["PENDING", "QUEUED", "PAUSED"].includes(status) ? "bg-accent-100 text-accent-700" : "bg-brand-100 text-brand-800";
  return <span className={`max-w-full rounded-full px-2.5 py-1 text-xs font-semibold ${tone}`}>{label}</span>;
}

export function operationDate(date: Date | null) {
  return date ? new Intl.DateTimeFormat("es", { dateStyle: "medium", timeZone: "UTC" }).format(date) : "Sin fecha";
}

const detailLink = "inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-brand-700 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-500";
const card = "surface-card relative isolate flex min-w-0 flex-col p-4 transition hover:border-brand-300 hover:shadow-md lg:h-full";
// Stretch the native link over the card; action controls sit above it as siblings.
const cardLink = "outline-none after:absolute after:inset-0 after:z-10 after:rounded-2xl focus-visible:after:outline-2 focus-visible:after:outline-offset-4 focus-visible:after:outline-brand-500";

function orderTotals(order: OrderRecord) {
  const total = order.items.reduce((sum, item) => sum + Number(item.unitPrice) * item.quantity, 0);
  const paid = order.payments.reduce((sum, payment) => sum + Number(payment.amount), 0);
  return { total, paid, balance: total - paid };
}

export function OrderAmounts({ order, currency }: { order: OrderRecord; currency: string }) {
  const { total, paid } = orderTotals(order);
  return <dl className="grid grid-cols-3 gap-3 rounded-xl bg-canvas p-3 text-xs text-muted">{[["Total", total], ["Pagado", paid], ["Saldo", total - paid]].map(([label, value]) => <div key={label}><dt>{label}</dt><dd className="mt-1 break-words font-bold text-brand-950">{formatMoney(Number(value), currency)}</dd></div>)}</dl>;
}

export function OrderItems({ order, currency, detail = false }: { order: OrderRecord; currency: string; detail?: boolean }) {
  const items = detail ? order.items : order.items.slice(0, 2);
  return <div><ul className="space-y-3">{items.map(item => <li key={item.id} className="flex items-start gap-3">
    <ProductThumbnail image={item.product?.images[0]} description={item.description} compact={!detail} />
    <div className="min-w-0 flex-1"><p className={`break-words text-sm ${detail ? "font-semibold" : "line-clamp-2"}`}>{item.quantity} × {item.description}</p>
      {detail && <><p className="mt-1 text-xs text-muted">{formatMoney(Number(item.unitPrice), currency)} por unidad · {formatMoney(Number(item.unitPrice) * item.quantity, currency)}</p><ul className="mt-2 space-y-1">{item.productionJobs.map(job => <li key={job.id}><Link href={`/produccion/${job.id}`} className={detailLink}>JOB-{shortId(job.id)} · {productionLabels[job.status]} · {job.quantity} unidades<ArrowUpRight size={14} aria-hidden="true" /></Link></li>)}</ul></>}
    </div>
  </li>)}</ul>{!detail && order.items.length > 2 && <p className="mt-2 text-xs text-muted">+{order.items.length - 2} partidas más en el detalle</p>}</div>;
}

function orderSchedulingLink(order: OrderRecord) {
  const canSchedule = ["CONFIRMED", "IN_PRODUCTION"].includes(order.status) && order.items.some(item => item.productionJobs.filter(job => !["CANCELLED", "FAILED"].includes(job.status)).reduce((sum, job) => sum + job.quantity, 0) < item.quantity);
  return canSchedule ? { href: `/produccion?pedido=${order.id}#programar-trabajo`, label: "Programar producción" } : undefined;
}

export function OrderActions({ order, detail = false }: { order: OrderRecord; detail?: boolean }) {
  const actions = orderStatusActions(order);
  return <div className="space-y-3">
    <OperationActions kind="order" id={order.id} reference={`PED-${shortId(order.id)}`} actions={actions} detail={detail} linkAction={orderSchedulingLink(order)} />
    {detail && !closedOrderStatuses.includes(order.status) && <p className="text-xs leading-5 text-muted">El pedido pasa a producción al programar un trabajo y queda listo cuando se completan todas sus unidades. Para cancelarlo, cancela primero los trabajos pendientes.</p>}
  </div>;
}

export function OrderCard({ order, currency }: { order: OrderRecord; currency: string }) {
  const firstItem = order.items[0];
  const product = firstItem?.description || "Pedido sin productos";
  const quantity = order.items.reduce((sum, item) => sum + item.quantity, 0);
  const extraProducts = order.items.length - 1;
  const { total, balance } = orderTotals(order);
  const hasActions = orderStatusActions(order).some(action => !action.danger) || Boolean(orderSchedulingLink(order));
  return <article className={card}>
    <header className="flex flex-wrap items-center justify-between gap-2">
      <p className="text-[11px] font-bold tracking-wide text-brand-700">PED-{shortId(order.id)}</p>
      <OperationBadge status={order.status} label={orderLabels[order.status]} />
    </header>
    <div className="mt-3 flex items-start gap-3">
      <ProductThumbnail image={firstItem?.product?.images[0]} description={product} compact />
      <div className="min-w-0">
        <h3 className="break-words text-sm font-semibold leading-5"><Link href={`/pedidos/${order.id}`} aria-label={`Abrir pedido PED-${shortId(order.id)} de ${order.customer?.name || "Sin cliente"}`} className={cardLink}><span className="line-clamp-2">{product}</span></Link></h3>
        <p className="mt-1 line-clamp-1 break-words text-sm text-muted">{order.customer?.name || "Sin cliente"}</p>
        <p className="mt-1 text-xs text-muted">{quantity} {quantity === 1 ? "unidad" : "unidades"}{extraProducts > 0 && <span> · +{extraProducts} {extraProducts === 1 ? "producto" : "productos"}</span>}</p>
      </div>
    </div>
    <dl className="mt-3 flex flex-wrap items-end justify-between gap-x-4 gap-y-1 border-t border-line pt-3">
      <div><dt className="text-[11px] text-muted">Total del pedido</dt><dd className="mt-0.5 break-words text-lg font-bold tracking-tight text-brand-950">{formatMoney(total, currency)}</dd></div>
      <div className="text-right text-xs"><dt className="text-muted">Saldo pendiente</dt><dd className={`mt-1 break-words font-semibold ${balance > 0 ? "text-ink" : "text-emerald-700"}`}>{formatMoney(balance, currency)}</dd></div>
    </dl>
    <footer className={`-mx-4 -mb-4 mt-3 grid items-center gap-3 rounded-b-2xl border-t border-line bg-canvas/60 px-4 py-3 ${hasActions ? "grid-cols-[minmax(0,1fr)_12rem] max-[359px]:grid-cols-1" : ""}`}>
      <div className="flex min-h-11 min-w-0 flex-col justify-center"><p className="flex items-center gap-1 text-[11px] text-muted"><Clock3 size={13} aria-hidden="true" />Entrega</p><p className="mt-0.5 text-xs font-medium text-ink">{operationDate(order.dueDate)}</p></div>
      {hasActions && <div className="min-w-0"><OrderActions order={order} /></div>}
    </footer>
  </article>;
}

export function ProductionActions({ job, detail = false }: { job: ProductionRecord; detail?: boolean }) {
  return <OperationActions kind="production" id={job.id} reference={`JOB-${shortId(job.id)}`} actions={productionStatusActions(job.status, job.orderItem.order.status)} detail={detail} />;
}

export function ProductionCard({ job }: { job: ProductionRecord }) {
  const hasActions = productionStatusActions(job.status, job.orderItem.order.status).some(action => !action.danger);
  return <article className={card}>
    <header className="flex flex-wrap items-center justify-between gap-2">
      <p className="text-[11px] font-bold tracking-wide text-brand-700">JOB-{shortId(job.id)}</p>
      <OperationBadge status={job.status} label={productionLabels[job.status]} />
    </header>
    <div className="mt-3 flex items-start gap-3">
      <ProductThumbnail image={job.orderItem.product?.images[0]} description={job.orderItem.description} compact />
      <div className="min-w-0">
        <h3 className="break-words text-sm font-semibold leading-5"><Link href={`/produccion/${job.id}`} aria-label={`Abrir trabajo JOB-${shortId(job.id)} de ${job.orderItem.order.customer?.name || "Sin cliente"}`} className={cardLink}><span className="line-clamp-2">{job.orderItem.description}</span></Link></h3>
        <p className="mt-1 line-clamp-1 break-words text-sm text-muted">{job.orderItem.order.customer?.name || "Sin cliente"}</p>
      </div>
    </div>
    <dl className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted">
      <div className="inline-flex items-center gap-1"><dt className="sr-only">Cantidad</dt><dd>{job.quantity} {job.quantity === 1 ? "unidad" : "unidades"}</dd></div>
      <div className="inline-flex min-w-0 items-center gap-1.5"><dt><span className="sr-only">Impresora</span><Printer size={14} aria-hidden="true" /></dt><dd className="min-w-0 break-words">{job.printer?.name || "Sin impresora"}</dd></div>
      <div className="inline-flex items-center gap-1.5"><dt><span className="sr-only">Tiempo estimado</span><Clock3 size={14} aria-hidden="true" /></dt><dd>{job.estimatedMinutes} min</dd></div>
    </dl>
    {hasActions && <footer className="mt-3 flex justify-end border-t border-line pt-3"><ProductionActions job={job} /></footer>}
  </article>;
}
