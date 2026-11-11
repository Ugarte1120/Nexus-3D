import type { Metadata } from "next";
import { getPrisma } from "@/db/client";
import { requirePrimaryBusiness } from "@/db/primary-business";
import { requireAuthenticatedUser } from "@/lib/auth/require-authenticated-user";
import { quoteTotal } from "@/domain/quotes/workflow";
import { NewQuote } from "./_components/new-quote";
import { QuoteInbox } from "./_components/quote-inbox";

export const metadata: Metadata = { title: "Cotizaciones" };

export default async function QuotesPage() {
  await requireAuthenticatedUser();
  const business = await requirePrimaryBusiness();
  const prisma = getPrisma();
  const [customers, products, quotes, requests] = await Promise.all([
    prisma.customer.findMany({ where: { businessId: business.id }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
    prisma.product.findMany({ where: { businessId: business.id, isActive: true }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
    prisma.quote.findMany({ where: { businessId: business.id }, select: {
      id: true, status: true, issuedAt: true, contactName: true, contactEmail: true, contactPhone: true, createdAt: true,
      customer: { select: { name: true, email: true, phone: true } }, order: { select: { id: true } },
      items: { select: { id: true, description: true, quantity: true, unitPrice: true, imageUrl: true }, orderBy: { id: "asc" } },
    }, orderBy: { createdAt: "desc" } }),
    prisma.quoteRequest.findMany({ where: { businessId: business.id }, include: { product: { select: { name: true, images: { orderBy: [{ position: "asc" }, { id: "asc" }], take: 1, select: { publicUrl: true } } } } }, orderBy: { createdAt: "desc" } }),
  ]);
  const date = (value: Date) => value.toLocaleDateString("es-MX", { timeZone: "UTC" });
  return <div className="mx-auto max-w-7xl space-y-7 px-5 py-8 md:px-8 lg:px-10 lg:py-10">
    <header><p className="section-kicker">Ventas · Nexus</p><h2 className="mt-2 text-3xl font-semibold">Cotizaciones</h2><p className="mt-3 max-w-2xl text-sm leading-6 text-muted">De la primera consulta al pedido. Prepara propuestas profesionales y da seguimiento a cada oportunidad.</p></header>
    <NewQuote customers={customers} products={products} />
    <QuoteInbox currency={business.currencyCode} requests={requests.map(request => ({ id: request.id, name: request.name, contact: [request.email, request.phone].filter(Boolean).join(" · "), product: request.product.name, quantity: request.quantity, date: date(request.createdAt), imageUrl: request.product.images[0]?.publicUrl ?? null, status: request.status }))} quotes={quotes.map(quote => ({ id: quote.id, name: quote.contactName ?? quote.customer?.name ?? "Sin cliente", contact: [quote.contactEmail ?? quote.customer?.email, quote.contactPhone ?? quote.customer?.phone].filter(Boolean).join(" · "), product: quote.items.map(item => item.description).join(", "), quantity: quote.items.reduce((s, item) => s + item.quantity, 0), date: date(quote.createdAt), imageUrl: quote.items[0]?.imageUrl ?? null, status: quote.status, issued: Boolean(quote.issuedAt), total: quoteTotal(quote.items.map(item => ({ ...item, unitPrice: item.unitPrice.toString() }))), orderId: quote.order?.id }))} />
  </div>;
}
