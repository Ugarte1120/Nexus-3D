"use server";

import { revalidatePath } from "next/cache";
import { withBusinessTransaction } from "@/db/business-transaction";
import { requirePrimaryBusiness } from "@/db/primary-business";
import { formId, formNumber, formText, formUuid } from "@/domain/operations/form-values";
import { assertProductionTransition } from "@/domain/operations/production-transitions";
import { Prisma } from "@/generated/prisma/client";
import { ProductionStatus } from "@/generated/prisma/enums";
import { requireAuthenticatedUser } from "@/lib/auth/require-authenticated-user";

export async function createProductionJob(formData: FormData) {
  await requireAuthenticatedUser();
  const business = await requirePrimaryBusiness();
  const orderItemId = formId(formData, "orderItemId");
  const printerId = formId(formData, "printerId");
  const requestId = formUuid(formData, "requestId");
  const quantity = formNumber(formData, "quantity", { integer: true, positive: true });
  await withBusinessTransaction(business.id, async tx => {
    const existing = await tx.productionJob.findUnique({ where: { requestId }, include: { orderItem: { include: { order: true } } } });
    if (existing) {
      if (existing.orderItem.order.businessId !== business.id || existing.orderItemId !== orderItemId || existing.printerId !== printerId || existing.quantity !== quantity) {
        throw new Error("La referencia de producción ya se utilizó con otros datos.");
      }
      return;
    }
    const [item, printer] = await Promise.all([
      tx.orderItem.findFirst({
        where: { id: orderItemId, order: { businessId: business.id, status: { in: ["CONFIRMED", "IN_PRODUCTION"] } } },
        include: { product: true },
      }),
      tx.printer.findFirst({ where: { id: printerId, businessId: business.id, status: { in: ["AVAILABLE", "PRINTING"] } } }),
    ]);
    if (!item || !printer) throw new Error("Order item or printer not found");
    const scheduled = await tx.productionJob.aggregate({
      where: { orderItemId, status: { notIn: ["CANCELLED", "FAILED"] } },
      _sum: { quantity: true },
    });
    if (Number(scheduled._sum.quantity ?? 0) + quantity > item.quantity) {
      throw new Error("La cantidad programada supera la cantidad del pedido.");
    }
    await tx.productionJob.create({
      data: { orderItemId, requestId, printerId, quantity, estimatedMinutes: item.product?.machineMinutes ?? 0 },
    });
    await tx.order.update({ where: { id: item.orderId }, data: { status: "IN_PRODUCTION" } });
  });
  revalidatePath("/(dashboard)", "layout");
  revalidatePath("/pedidos");
}

export async function updateProductionStatus(formData: FormData) {
  await requireAuthenticatedUser();
  const business = await requirePrimaryBusiness();
  const status = formText(formData, "status", 30);
  if (!Object.values(ProductionStatus).includes(status as ProductionStatus)) {
    throw new Error("Invalid production status");
  }
  const jobId = formId(formData, "jobId");
  await withBusinessTransaction(business.id, async (tx) => {
    const job = await tx.productionJob.findFirst({
      where: { id: jobId, orderItem: { order: { businessId: business.id } } },
      include: {
        orderItem: {
          include: { product: { include: { materials: true } }, order: true },
        },
      },
    });
    if (!job) throw new Error("Production job not found");
    const nextStatus = status as ProductionStatus;
    assertProductionTransition(job.status, nextStatus);
    if (job.status === nextStatus) return;
    if (["CANCELLED", "COMPLETED"].includes(job.orderItem.order.status)) {
      throw new Error("No se puede modificar la producción de un pedido finalizado.");
    }
    const data = {
      status: nextStatus,
      startedAt: nextStatus === "PRINTING" && !job.startedAt ? new Date() : job.startedAt,
      completedAt: nextStatus === "COMPLETED" ? new Date() : null,
    };
    await tx.productionJob.update({ where: { id: job.id }, data });

    if (nextStatus === "COMPLETED" && job.status !== "COMPLETED" && job.orderItem.product) {
      for (const component of job.orderItem.product.materials) {
        const requiredQuantity = component.quantity.times(job.quantity);
        const stock = await tx.inventoryMovement.aggregate({
          where: { materialId: component.materialId },
          _sum: { quantityDelta: true },
        });
        if (new Prisma.Decimal(stock._sum.quantityDelta ?? 0).lessThan(requiredQuantity)) {
          throw new Error("No hay material suficiente para completar la producción.");
        }
        await tx.inventoryMovement.create({
          data: {
            materialId: component.materialId,
            productionJobId: job.id,
            type: "CONSUMPTION",
            quantityDelta: requiredQuantity.negated(),
            note: `Consumo de producción ${job.id}`,
          },
        });
      }
    }
    if (nextStatus === "COMPLETED") {
      const orderItems = await tx.orderItem.findMany({
        where: { orderId: job.orderItem.orderId },
        include: { productionJobs: { where: { status: "COMPLETED" } } },
      });
      const orderIsReady = orderItems.length > 0 && orderItems.every(
        (item) =>
          item.productionJobs.reduce((sum, productionJob) => sum + productionJob.quantity, 0) >=
          item.quantity,
      );
      if (orderIsReady) {
        await tx.order.update({
          where: { id: job.orderItem.orderId },
          data: { status: "READY" },
        });
      }
    }
  });
  revalidatePath("/(dashboard)", "layout");
  revalidatePath("/inventario");
  revalidatePath("/pedidos");
}
