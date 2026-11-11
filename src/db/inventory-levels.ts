import "server-only";

import { getPrisma } from "./client";

export type InventoryLevel = { id: string; stock: string; low: boolean };

export async function getInventoryLevels(businessId: string): Promise<InventoryLevel[]> {
  // Aggregate the entire history in PostgreSQL, preserving numeric precision.
  return getPrisma().$queryRaw<InventoryLevel[]>`
    SELECT m.id, COALESCE(SUM(i."quantityDelta"), 0)::text AS stock,
      COALESCE(SUM(i."quantityDelta"), 0) <= m."reorderPoint" AS low
    FROM materials m
    LEFT JOIN inventory_movements i ON i."materialId" = m.id
    WHERE m."businessId" = ${businessId}::uuid AND m."isActive" = true
    GROUP BY m.id
  `;
}
