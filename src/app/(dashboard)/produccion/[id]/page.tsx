import Link from "next/link";
import { notFound } from "next/navigation";
import { Package } from "lucide-react";
import { getPrisma } from "@/db/client";
import { requirePrimaryBusiness } from "@/db/primary-business";
import { requireAuthenticatedUser } from "@/lib/auth/require-authenticated-user";
import { productionInclude } from "@/lib/operations/queries";
import { shortId } from "@/domain/operations/format";
import { productionLabels } from "@/domain/operations/status-actions";
import { BackLink } from "../../_components/back-link";
import { OperationBadge, ProductionActions, operationDate } from "../../_components/operation-cards";
import { ProductThumbnail, QuoteReference } from "../../_components/operations-card-details";

export const metadata = { title: "Detalle de producción" };

export default async function ProductionDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAuthenticatedUser();
  const business = await requirePrimaryBusiness();
  const { id } = await params;
  if (!/^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i.test(id)) notFound();
  const job = await getPrisma().productionJob.findFirst({ where: { id, orderItem: { order: { businessId: business.id } } }, include: productionInclude });
  if (!job) notFound();
  return <div className="mx-auto max-w-7xl space-y-5 px-4 py-5 md:px-8 lg:px-10">
    <BackLink href="/produccion">Volver a producción</BackLink>
    <header className="flex flex-wrap items-start justify-between gap-3"><div><p className="section-kicker">Trabajo de producción</p><h2 className="mt-1 text-2xl font-semibold sm:text-3xl">JOB-{shortId(job.id)}</h2><p className="mt-2 text-sm text-muted">Creado: {operationDate(job.createdAt)}</p></div><OperationBadge status={job.status} label={productionLabels[job.status]} /></header>
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="min-w-0 space-y-5">
        <section className="surface-card p-4 sm:p-6"><div className="flex items-start gap-4"><ProductThumbnail image={job.orderItem.product?.images[0]} description={job.orderItem.description} /><div className="min-w-0"><h3 className="break-words text-lg font-semibold">{job.orderItem.description}</h3><p className="mt-2 text-sm text-muted">{job.quantity} unidades · {job.orderItem.order.customer?.name || "Sin cliente"}</p></div></div><div className="mt-4 flex flex-wrap items-center gap-x-5"><p className="flex min-h-11 flex-wrap items-center gap-x-2 text-sm"><span className="text-muted">Pedido:</span><Link href={`/pedidos/${job.orderItem.order.id}`} className="inline-flex min-h-11 items-center gap-2 font-semibold text-brand-800 underline underline-offset-4"><Package size={16} aria-hidden="true" />PED-{shortId(job.orderItem.order.id)}</Link></p><QuoteReference quoteId={job.orderItem.order.quoteId} /></div></section>
        <section className="surface-card p-4 sm:p-6"><h3 className="font-semibold">Información del taller</h3><dl className="mt-4 grid gap-5 text-sm sm:grid-cols-2">{[["Impresora", job.printer?.name || "Sin impresora"], ["Tiempo estimado", `${job.estimatedMinutes} min`], ["Tiempo real", job.actualMinutes === null ? "Sin registrar" : `${job.actualMinutes} min`], ["Inicio", operationDate(job.startedAt)], ["Finalización", operationDate(job.completedAt)]].map(([label, value]) => <div key={label}><dt className="text-xs text-muted">{label}</dt><dd className="mt-1 font-semibold">{value}</dd></div>)}</dl></section>
      </div>
      <aside className="surface-card space-y-4 p-4 sm:p-6 lg:sticky lg:top-5"><h3 className="font-semibold">Acciones del trabajo</h3><ProductionActions job={job} detail /><p className="text-xs leading-5 text-muted">Completar un trabajo registra el consumo de materiales. Cuando se terminan todas las unidades del pedido, este pasa automáticamente a listo.</p></aside>
    </div>
  </div>;
}
