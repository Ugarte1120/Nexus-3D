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
      id: true, status: true, issuedAt: true, contactName: true, contactEmail: true, contactPhone: true, createdAt: true, supersededAt: true, versionNumber: true,
      customer: { select: { name: true, email: true, phone: true } }, order: { select: { id: true } },
      items: { select: { id: true, description: true, quantity: true, unitPrice: true, imageUrl: true }, orderBy: { id: "asc" } },
    }, orderBy: { createdAt: "desc" } }),
    prisma.quoteRequest.findMany({ where: { businessId: business.id }, include: { items: { orderBy: { position: "asc" }, include: { product: { select: { name: true, images: { orderBy: [{ position: "asc" }, { id: "asc" }], take: 1, select: { publicUrl: true } } } } } } }, orderBy: { createdAt: "desc" } }),
  ]);
  const date = (value: Date) => value.toLocaleDateString("es-MX", { timeZone: "UTC" });
  const requestRows = requests.map(request => ({
    id: request.id, name: request.name, contact: [request.email, request.phone].filter(Boolean).join(" · "),
    product: request.ideaQuantity ? "Idea personalizada" : request.items.map(item => item.product.name).join(", "),
    quantity: request.ideaQuantity ?? request.items.reduce((sum, item) => sum + item.quantity, 0),
    date: date(request.createdAt), imageUrl: request.items[0]?.product.images[0]?.publicUrl ?? null, status: request.status,
  }));
  return <div className="mx-auto max-w-7xl space-y-4 px-4 py-5 sm:space-y-6 md:px-8 lg:px-10 lg:py-10">
    <header className="flex flex-wrap items-center justify-between gap-3">
      <div><p className="section-kicker">Ventas · Nexus</p><h2 className="mt-1 text-2xl font-semibold sm:text-3xl">Cotizaciones</h2></div>
      <div className="ml-auto shrink-0"><NewQuote customers={customers} products={products} /></div>
    </header>
    <QuoteInbox currency={business.currencyCode} requests={requestRows} quotes={quotes.map(quote => ({ id: quote.id, versionNumber: quote.versionNumber, name: quote.contactName ?? quote.customer?.name ?? "Sin cliente", contact: [quote.contactEmail ?? quote.customer?.email, quote.contactPhone ?? quote.customer?.phone].filter(Boolean).join(" · "), product: quote.items.map(item => item.description).join(", "), quantity: quote.items.reduce((s, item) => s + item.quantity, 0), date: date(quote.createdAt), imageUrl: quote.items[0]?.imageUrl ?? null, status: quote.supersededAt ? "SUPERSEDED" : quote.status, issued: Boolean(quote.issuedAt), total: quoteTotal(quote.items.map(item => ({ ...item, unitPrice: item.unitPrice.toString() }))), orderId: quote.order?.id }))} />
  </div>;
}
