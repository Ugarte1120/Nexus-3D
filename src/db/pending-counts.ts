import "server-only";

import type { PendingCounts } from "@/domain/operations/pending-counts";
import { getPrisma } from "./client";
import { getInventoryLevels } from "./inventory-levels";

export async function getPendingCounts(businessId: string): Promise<PendingCounts> {
  const prisma = getPrisma();
  const [requests, quotes, orders, production, inventory] = await Promise.all([
    prisma.quoteRequest.count({ where: { businessId, status: "NEW" } }),
    prisma.quote.count({ where: { businessId, supersededAt: null, OR: [
      { status: "DRAFT" },
      { status: "ACCEPTED", order: null },
    ] } }),
    prisma.order.count({ where: { businessId, status: { in: ["PENDING", "READY"] } } }),
    prisma.productionJob.count({ where: {
      status: { in: ["QUEUED", "PAUSED", "FAILED"] },
      orderItem: { order: { businessId, status: { notIn: ["COMPLETED", "CANCELLED"] } } },
    } }),
    getInventoryLevels(businessId),
  ]);
  return {
    "/cotizaciones": requests + quotes,
    "/pedidos": orders,
    "/produccion": production,
    "/inventario": inventory.filter(level => level.low).length,
  };
}
