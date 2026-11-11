import Link from "next/link";
import { notFound } from "next/navigation";
import { FileText } from "lucide-react";
import { getPrisma } from "@/db/client";
import { requirePrimaryBusiness } from "@/db/primary-business";
import { requireAuthenticatedUser } from "@/lib/auth/require-authenticated-user";
import { getQuoteDetail } from "@/lib/quotes/queries";
import { shortId } from "@/domain/operations/format";
import { quoteLabels } from "@/domain/quotes/workflow";
import { QuoteWorkspace } from "../_components/quote-workspace";
import { BackLink } from "../../_components/back-link";

export const metadata = { title: "Detalle de cotización" };

export default async function QuoteDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAuthenticatedUser();
  const business = await requirePrimaryBusiness();
  const { id } = await params;
  if (!/^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i.test(id)) notFound();
  const quote = await getQuoteDetail(id, business.id);
  if (!quote) notFound();
  const customers = quote.status === "SENT" && !quote.customerId
    ? await getPrisma().customer.findMany({ where: { businessId: business.id }, select: { id: true, name: true, email: true, phone: true }, orderBy: { name: "asc" } }) : [];
  return <div className="mx-auto max-w-7xl space-y-6 px-5 py-8 md:px-8 lg:px-10">
    <BackLink href="/cotizaciones">Volver a cotizaciones</BackLink>
    <header className="flex flex-wrap items-start justify-between gap-3"><div><p className="section-kicker">Propuesta comercial</p><h2 className="mt-2 text-3xl font-semibold">COT-{shortId(quote.id)}</h2><p className="mt-2 text-sm text-muted">Creada el {quote.createdAt.toLocaleDateString("es-MX", { timeZone: "UTC" })} · {quoteLabels[quote.status]}</p></div><FileText className="text-brand-700" size={32} /></header>
    {(quote.originalMessage || quote.requestId) && <section className="rounded-2xl border border-line bg-surface p-5"><p className="section-kicker">Solicitud original del cliente</p>{quote.originalMessage && <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-6">{quote.originalMessage}</p>}{quote.requestId && <Link href={`/cotizaciones/solicitudes/${quote.requestId}`} className="mt-3 inline-flex min-h-11 items-center text-sm font-semibold text-brand-700">Ver solicitud recibida →</Link>}</section>}
    <QuoteWorkspace quote={{
      id: quote.id, status: quote.status, revision: quote.revision, updatedAt: quote.updatedAt.toISOString(), currency: quote.business.currencyCode,
      contactName: quote.contactName ?? quote.customer?.name ?? "", contactEmail: quote.contactEmail ?? "", contactPhone: quote.contactPhone ?? "", validUntil: quote.validUntil?.toISOString().slice(0, 10) ?? "",
      notes: quote.notes ?? "", internalNotes: quote.internalNotes ?? "", deliveryTerms: quote.deliveryTerms ?? "", paymentTerms: quote.paymentTerms ?? "",
      customerId: quote.customerId, customerName: quote.customer?.name ?? null, orderId: quote.order?.id ?? null, issued: Boolean(quote.issuedAt),
      items: quote.items.map(item => ({ id: item.id, description: item.description, quantity: item.quantity, unitPrice: item.unitPrice.toString(), imageUrl: item.imageUrl ?? item.product?.images[0]?.publicUrl ?? null })),
    }} customers={customers} />
    <section className="surface-card p-5 sm:p-6"><p className="section-kicker">Seguimiento</p><h3 className="section-title">Historial de la cotización</h3><ol className="mt-5 space-y-4">{quote.activity.map(event => <li key={event.id} className="border-l-2 border-brand-200 pl-4"><p className="text-sm font-semibold">{event.label}</p><time className="text-xs text-muted" dateTime={event.createdAt.toISOString()}>{event.createdAt.toLocaleString("es-MX", { timeZone: "UTC" })} UTC</time></li>)}{!quote.activity.length && <li className="text-sm text-muted">Cotización anterior al registro de seguimiento.</li>}</ol></section>
  </div>;
}
