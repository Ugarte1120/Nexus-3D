import "server-only";

import { getPrisma } from "./client";

export async function getDashboardAttention(businessId: string) {
  const prisma = getPrisma();
  const [requests, deliveries, pausedJobs] = await Promise.all([
    prisma.quoteRequest.findMany({
      where: { businessId, status: "NEW" }, orderBy: [{ createdAt: "asc" }, { id: "asc" }], take: 3,
      select: { id: true, name: true },
    }),
    prisma.order.findMany({
      where: { businessId, status: { notIn: ["COMPLETED", "CANCELLED"] }, dueDate: { not: null } },
      orderBy: [{ dueDate: "asc" }, { id: "asc" }], take: 3,
      select: { id: true, dueDate: true, customer: { select: { name: true } } },
    }),
    prisma.productionJob.findMany({
      where: { status: "PAUSED", orderItem: { order: { businessId, status: { notIn: ["COMPLETED", "CANCELLED"] } } } },
      orderBy: [{ updatedAt: "asc" }, { id: "asc" }], take: 3,
      select: { id: true, orderItem: { select: { description: true } } },
    }),
  ]);
  return { requests, deliveries, pausedJobs };
}
