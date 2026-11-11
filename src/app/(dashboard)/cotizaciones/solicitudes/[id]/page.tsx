import Link from "next/link";
import { notFound } from "next/navigation";
import { getPrisma } from "@/db/client";
import { requirePrimaryBusiness } from "@/db/primary-business";
import { requireAuthenticatedUser } from "@/lib/auth/require-authenticated-user";
import { requestLabels } from "@/domain/quotes/workflow";
import { ActionForm, primaryButton } from "../../_components/action-form";
import { BackLink } from "../../../_components/back-link";

export const metadata = { title: "Solicitud de cotización" };

export default async function RequestDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAuthenticatedUser();
  const business = await requirePrimaryBusiness();
  const { id } = await params;
  if (!/^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i.test(id)) notFound();
  const request = await getPrisma().quoteRequest.findFirst({ where: { id, businessId: business.id }, include: { product: { include: { images: { orderBy: [{ position: "asc" }, { id: "asc" }], take: 1 } } }, quote: { select: { id: true } } } });
  if (!request) notFound();
  return <div className="mx-auto max-w-5xl space-y-6 px-5 py-8 md:px-8">
    <BackLink href="/cotizaciones">Volver a cotizaciones</BackLink>
    <header><p className="section-kicker">Solicitud del catálogo</p><h2 className="mt-2 break-words text-3xl font-semibold">{request.name}</h2><p className="mt-2 text-sm text-muted">{requestLabels[request.status]} · {request.createdAt.toLocaleDateString("es-MX", { timeZone: "UTC" })}</p></header>
    <div className="grid items-start gap-6 md:grid-cols-[minmax(0,1fr)_300px]">
      <div className="min-w-0 space-y-6"><section className="surface-card p-6"><h3 className="section-title">Producto solicitado</h3><div className="mt-5 flex flex-wrap items-center gap-5">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {request.product.images[0] && <img src={request.product.images[0].publicUrl} alt={request.product.name} className="size-36 rounded-2xl bg-white object-contain" />}
        <div className="min-w-0"><p className="break-words text-xl font-semibold">{request.product.name}</p><p className="mt-2 text-muted">{request.quantity} unidades</p></div>
      </div></section><section className="surface-card p-6"><h3 className="section-title">Mensaje del cliente</h3><p className="mt-4 whitespace-pre-wrap break-words text-sm leading-7">{request.message || "El cliente no agregó comentarios."}</p></section></div>
      <aside className="surface-card space-y-5 p-6"><div><p className="section-kicker">Contacto del prospecto</p><p className="mt-3 break-words font-semibold">{request.name}</p>{request.email && <p className="mt-2 break-all text-sm">{request.email}</p>}{request.phone && <p className="mt-2 text-sm">{request.phone}</p>}</div>
        {request.quote ? <Link href={`/cotizaciones/${request.quote.id}`} className={`${primaryButton} w-full`}>Abrir cotización</Link> : request.status === "CONVERTED" ? <p className="text-sm text-muted">Solicitud convertida antes de este flujo. Busca su cotización en la bandeja; no se creará otra.</p> : request.status !== "CLOSED" ? <><ActionForm intent="prepare" values={{ requestId: request.id }} label="Preparar cotización" /><p className="text-xs leading-5 text-muted">Se abrirá un borrador editable. El cliente se registra únicamente cuando acepte.</p>{request.status === "NEW" && <ActionForm intent="request-status" values={{ requestId: request.id, status: "CONTACTED" }} label="Marcar contactada" secondary />}<ActionForm intent="request-status" values={{ requestId: request.id, status: "CLOSED" }} label="Cerrar solicitud" confirm="¿Cerrar esta solicitud sin preparar una cotización?" secondary /></> : <ActionForm intent="request-status" values={{ requestId: request.id, status: "NEW" }} label="Reabrir solicitud" secondary />}
      </aside>
    </div>
  </div>;
}
