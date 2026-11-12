import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { getPrisma } from "@/db/client";

// Never load the stored PDF into lists or the client editor.
export const quoteDetailSelect = {
  id: true, businessId: true, customerId: true, status: true, validUntil: true,
  notes: true, contactName: true, contactEmail: true, contactPhone: true,
  requestId: true, originalMessage: true, internalNotes: true, deliveryTerms: true,
  rootQuoteId: true, previousVersionId: true, versionNumber: true, adjustmentReason: true, supersededAt: true,
  nextVersion: { select: { id: true, versionNumber: true, issuedAt: true } },
  paymentTerms: true, revision: true, issuedAt: true, createdAt: true, updatedAt: true,
  business: { select: { name: true, currencyCode: true, locale: true, timezone: true } },
  customer: { select: { id: true, name: true, email: true, phone: true } },
  order: { select: { id: true } },
  items: { orderBy: { id: "asc" }, include: { product: { select: {
    images: { orderBy: [{ position: "asc" }, { id: "asc" }], take: 1 },
  } } } },
  activity: { orderBy: [{ createdAt: "desc" }, { id: "desc" }] },
} satisfies Prisma.QuoteSelect;

export function getQuoteDetail(id: string, businessId: string) {
  return getPrisma().quote.findFirst({ where: { id, businessId }, select: quoteDetailSelect });
}
export type QuoteDetail = NonNullable<Awaited<ReturnType<typeof getQuoteDetail>>>;
