import "server-only";

import { getPrisma } from "./client";
import type { Prisma } from "@/generated/prisma/client";

// All stock, scheduling, payment and order-state writers use the same lock.
// READ COMMITTED gives queries after the lock the preceding writer's commits.
export async function withBusinessTransaction<T>(
  businessId: string,
  work: (tx: Prisma.TransactionClient) => Promise<T>,
) {
  return getPrisma().$transaction(async tx => {
    const rows = await tx.$queryRaw<{ id: string }[]>`
      SELECT id FROM public.businesses WHERE id = ${businessId}::uuid FOR UPDATE
    `;
    if (!rows.length) throw new Error("Business not found");
    return work(tx);
  }, { isolationLevel: "ReadCommitted", maxWait: 10_000, timeout: 15_000 });
}
