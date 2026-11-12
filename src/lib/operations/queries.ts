import type { Prisma } from "@/generated/prisma/client";

export const orderInclude = {
  customer: true,
  items: { include: { product: { select: { images: { orderBy: [{ position: "asc" }, { id: "asc" }], take: 1 } } }, productionJobs: true } },
  payments: true,
} satisfies Prisma.OrderInclude;

export const productionInclude = {
  printer: true,
  orderItem: { include: { order: { include: { customer: true } }, product: { select: { images: { orderBy: [{ position: "asc" }, { id: "asc" }], take: 1 } } } } },
} satisfies Prisma.ProductionJobInclude;

export type OrderRecord = Prisma.OrderGetPayload<{ include: typeof orderInclude }>;
export type ProductionRecord = Prisma.ProductionJobGetPayload<{ include: typeof productionInclude }>;
