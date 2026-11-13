import Link from "next/link";
import { notFound } from "next/navigation";
import { getPrisma } from "@/db/client";
import { requirePrimaryBusiness } from "@/db/primary-business";
import { requireAuthenticatedUser } from "@/lib/auth/require-authenticated-user";
import { requestLabels } from "@/domain/quotes/workflow";
import { ActionForm, primaryButton } from "../../_components/action-form";
import { BackLink } from "../../../_components/back-link";
import { RequestReferences } from "../../_components/request-references";

export const metadata = { title: "Solicitud de cotización" };

export default async function RequestDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAuthenticatedUser();
  const business = await requirePrimaryBusiness();
  const { id } = await params;
  if (!/^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i.test(id)) notFound();
  const request = await getPrisma().quoteRequest.findFirst({ where: { id, businessId: business.id }, include: { items: { orderBy: { position: "asc" }, include: { product: { include: { images: { orderBy: [{ position: "asc" }, { id: "asc" }], take: 1 } } } } }, quote: { select: { id: true } } } });
  if (!request) notFound();
  return <div className="mx-auto max-w-5xl space-y-4 px-4 py-5 sm:space-y-6 md:px-8">
    <BackLink href="/cotizaciones">Volver a cotizaciones</BackLink>
    <header><p className="section-kicker">Solicitud del catálogo</p><h2 className="mt-1 break-words text-2xl font-semibold sm:text-3xl">{request.name}</h2><p className="mt-1 text-sm text-muted">{requestLabels[request.status]} · {request.createdAt.toLocaleDateString("es-MX", { timeZone: "UTC" })}</p></header>
    <div className="grid items-start gap-6 md:grid-cols-[minmax(0,1fr)_300px]">
      <div className="min-w-0 space-y-4"><section className="surface-card p-4 sm:p-6"><h3 className="section-title">{request.ideaQuantity ? "Idea personalizada" : "Productos solicitados"}</h3>{request.ideaQuantity && <div className="mt-4"><p className="text-sm text-muted">Cantidad estimada: {request.ideaQuantity} unidades</p><p className="mt-3 whitespace-pre-wrap break-words text-sm leading-7">{request.message}</p></div>}{request.items.map(item => <div key={item.id} className="mt-4 flex items-start gap-3 border-b border-line pb-4 last:border-0">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {item.product.images[0] && <img src={item.product.images[0].publicUrl} alt={item.product.name} className="size-20 shrink-0 rounded-xl bg-white object-contain sm:size-28" />}
        <div className="min-w-0"><p className="break-words font-semibold sm:text-xl">{item.product.name}</p><p className="mt-1 text-sm text-muted">{item.quantity} unidades</p>{item.message && <p className="mt-2 whitespace-pre-wrap break-words text-sm text-muted">{item.message}</p>}</div>
      </div>)}</section><RequestReferences requestId={request.id} />{!request.ideaQuantity && <details className="surface-card px-4 sm:px-6"><summary className="flex min-h-14 cursor-pointer items-center justify-between text-sm font-semibold">Mensaje del cliente<span aria-hidden="true">⌄</span></summary><p className="mb-4 whitespace-pre-wrap break-words text-sm leading-7">{request.message || "El cliente no agregó comentarios."}</p></details>}</div>
      <aside className="surface-card order-first space-y-4 p-4 md:order-none sm:p-6"><div><p className="section-kicker">Contacto del prospecto</p><div className="mt-2 flex flex-wrap gap-2">{request.phone && <a href={`tel:${request.phone.replace(/[^+\d]/g, "")}`} className="inline-flex min-h-11 items-center rounded-xl border border-line px-3 text-sm font-semibold">{request.phone}</a>}{request.email && <a href={`mailto:${encodeURIComponent(request.email)}`} className="inline-flex min-h-11 items-center break-all rounded-xl border border-line px-3 text-sm">{request.email}</a>}</div></div>
        {request.quote ? <Link href={`/cotizaciones/${request.quote.id}`} className={`${primaryButton} w-full`}>Abrir cotización</Link> : request.status === "CONVERTED" ? <p className="text-sm text-muted">Solicitud convertida antes de este flujo. Busca su cotización en la bandeja; no se creará otra.</p> : request.status !== "CLOSED" ? <><ActionForm intent="prepare" values={{ requestId: request.id }} label="Preparar cotización" /><p className="text-xs leading-5 text-muted">Se abrirá un borrador editable. El cliente se registra únicamente cuando acepte.</p>{request.status === "NEW" && <ActionForm intent="request-status" values={{ requestId: request.id, status: "CONTACTED" }} label="Marcar contactada" secondary />}<ActionForm intent="request-status" values={{ requestId: request.id, status: "CLOSED" }} label="Cerrar solicitud" confirm="¿Cerrar esta solicitud sin preparar una cotización?" secondary /></> : <ActionForm intent="request-status" values={{ requestId: request.id, status: "NEW" }} label="Reabrir solicitud" secondary />}
      </aside>
    </div>
  </div>;
}
