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
import { RequestReferences } from "../_components/request-references";

export const metadata = { title: "Detalle de cotización" };

export default async function QuoteDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAuthenticatedUser();
  const business = await requirePrimaryBusiness();
  const { id } = await params;
  if (!/^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i.test(id)) notFound();
  const quote = await getQuoteDetail(id, business.id);
  if (!quote) notFound();
  const rootId = quote.rootQuoteId ?? quote.id;
  const versions = await getPrisma().quote.findMany({ where: { businessId: business.id, OR: [{ id: rootId }, { rootQuoteId: rootId }] }, select: { id: true, versionNumber: true, status: true, issuedAt: true, supersededAt: true, adjustmentReason: true, order: { select: { id: true } } }, orderBy: { versionNumber: "asc" } });
  const familyHasOrder = versions.some(version => version.order);
  const customers = quote.status === "SENT" && !quote.customerId
    ? await getPrisma().customer.findMany({ where: { businessId: business.id }, select: { id: true, name: true, email: true, phone: true }, orderBy: { name: "asc" } }) : [];
  return <div className="mx-auto max-w-7xl space-y-4 px-4 py-5 sm:space-y-6 md:px-8 lg:px-10">
    <BackLink href="/cotizaciones">Volver a cotizaciones</BackLink>
    <header className="flex flex-wrap items-start justify-between gap-3"><div><p className="section-kicker">Propuesta comercial</p><h2 className="mt-1 text-2xl font-semibold sm:text-3xl">COT-{shortId(quote.id)}</h2><p className="mt-1 text-xs text-muted sm:text-sm">{quote.createdAt.toLocaleDateString("es-MX", { timeZone: "UTC" })} · {quote.status === "DRAFT" && quote.issuedAt ? "PDF listo · pendiente de envío" : quoteLabels[quote.status]}</p></div><FileText className="text-brand-700" size={26} /></header>
    {quote.originalMessage && <details className="surface-card px-4 sm:px-6"><summary className="flex min-h-14 cursor-pointer items-center justify-between gap-3 text-sm font-semibold">Indicaciones originales del cliente<span aria-hidden="true">⌄</span></summary><p className="mb-5 whitespace-pre-wrap break-words text-sm leading-7">{quote.originalMessage}</p></details>}
    {quote.requestId && <RequestReferences requestId={quote.requestId} />}
    <QuoteWorkspace key={quote.id} quote={{
      id: quote.id, status: quote.status, revision: quote.revision, updatedAt: quote.updatedAt.toISOString(), currency: quote.business.currencyCode,
      contactName: quote.contactName ?? quote.customer?.name ?? "", contactEmail: quote.contactEmail ?? "", contactPhone: quote.contactPhone ?? "", validUntil: quote.validUntil?.toISOString().slice(0, 10) ?? "",
      notes: quote.notes ?? "", internalNotes: quote.internalNotes ?? "", deliveryTerms: quote.deliveryTerms ?? "", paymentTerms: quote.paymentTerms ?? "",
      customerId: quote.customerId, customerName: quote.customer?.name ?? null, orderId: quote.order?.id ?? null, issued: Boolean(quote.issuedAt),
      versionNumber: quote.versionNumber, adjustmentReason: quote.adjustmentReason ?? "", previousVersionId: quote.previousVersionId, supersededAt: quote.supersededAt?.toISOString() ?? null, familyHasOrder, nextVersionId: quote.nextVersion?.id ?? null,
      items: quote.items.map(item => ({ id: item.id, description: item.description, quantity: item.quantity, unitPrice: item.unitPrice.toString(), imageUrl: item.imageUrl ?? item.product?.images[0]?.publicUrl ?? null })),
    }} customers={customers} />
    {versions.length > 1 && <section className="surface-card p-4 sm:p-6"><h3 className="section-title">Versiones de la cotización</h3><p className="mt-2 text-sm text-muted">Cada PDF emitido se conserva. Una nueva versión requiere su propia aceptación.</p><ol className="mt-4 space-y-4">{versions.map(version => <li key={version.id} className="border-l-2 border-brand-200 pl-4"><a href={`/cotizaciones/${version.id}`} aria-current={version.id === quote.id ? "page" : undefined} className="inline-flex min-h-11 items-center font-semibold text-brand-800">Versión {version.versionNumber} · COT-{shortId(version.id)}</a><p className="text-sm text-muted">{version.supersededAt ? "Reemplazada" : version.status === "DRAFT" && !version.issuedAt ? "Borrador · aún no reemplaza la propuesta anterior" : quoteLabels[version.status]}</p>{version.adjustmentReason && <p className="mt-1 whitespace-pre-wrap break-words text-sm">{version.adjustmentReason}</p>}</li>)}</ol></section>}
    <details className="surface-card px-4 sm:px-6"><summary className="flex min-h-14 cursor-pointer items-center justify-between gap-3 text-sm font-semibold">Historial de la cotización · {quote.activity.length}<span aria-hidden="true">⌄</span></summary><ol className="mb-5 mt-3 space-y-4">{quote.activity.map(event => <li key={event.id} className="border-l-2 border-brand-200 pl-4"><p className="text-sm font-semibold">{event.label}</p><time className="text-xs text-muted" dateTime={event.createdAt.toISOString()}>{event.createdAt.toLocaleString("es-MX", { timeZone: "UTC" })} UTC</time></li>)}{!quote.activity.length && <li className="text-sm text-muted">Cotización anterior al registro de seguimiento.</li>}</ol></details>
  </div>;
}
