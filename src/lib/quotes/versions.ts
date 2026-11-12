import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { QuoteWorkflowError } from "@/domain/quotes/workflow";

type Version = { id: string; rootQuoteId?: string | null; previousVersionId?: string | null; supersededAt?: Date | null; adjustmentReason?: string | null };

// Always call under withBusinessTransaction: issuance and order creation share its lock.
export async function assertOperableVersion(tx: Prisma.TransactionClient, businessId: string, quote: Version) {
  if (quote.supersededAt) throw new QuoteWorkflowError("Esta versión fue reemplazada. Abre la versión vigente de la cotización.");
  const rootId = quote.rootQuoteId ?? quote.id;
  const order = await tx.order.findFirst({ where: { businessId, quote: { OR: [{ id: rootId }, { rootQuoteId: rootId }] } }, select: { id: true } });
  if (order) throw new QuoteWorkflowError("Esta cotización ya tiene un pedido. No se puede modificar ni emitir otra versión.");
}

export function assertAdjustmentReason(quote: Version) {
  if (quote.previousVersionId && !quote.adjustmentReason?.trim()) throw new QuoteWorkflowError("Explica el motivo del ajuste antes de generar la nueva versión. El cliente lo verá en el PDF.");
}

export async function supersedePreviousVersion(tx: Prisma.TransactionClient, businessId: string, quote: Version, issuedAt: Date) {
  if (!quote.previousVersionId) return;
  const previous = await tx.quote.findFirst({ where: { id: quote.previousVersionId, businessId }, select: { id: true, supersededAt: true } });
  if (!previous || previous.supersededAt) throw new QuoteWorkflowError("La versión anterior cambió. Recarga antes de emitir la propuesta.");
  await tx.quote.update({ where: { id: previous.id }, data: { supersededAt: issuedAt, revision: { increment: 1 }, activity: { create: { label: "Propuesta reemplazada por una nueva versión · aceptación anterior no transferida" } } } });
}
