"use server";

import { revalidatePath } from "next/cache";
import { getPrisma } from "@/db/client";
import { withBusinessTransaction } from "@/db/business-transaction";
import { requirePrimaryBusiness } from "@/db/primary-business";
import { formId, formNumber, formText, optionalFormText } from "@/domain/operations/form-values";
import { OrderStatus } from "@/generated/prisma/enums";
import { requireAuthenticatedUser } from "@/lib/auth/require-authenticated-user";

export async function createOrder(formData: FormData) {
  await requireAuthenticatedUser();
  const business = await requirePrimaryBusiness();
  const prisma = getPrisma();
  const product = await prisma.product.findFirst({
    where: { id: formId(formData, "productId"), businessId: business.id },
  });
  if (!product) throw new Error("Product not found");
  const dueDate = optionalFormText(formData, "dueDate", 20);
  await prisma.order.create({
    data: {
      businessId: business.id,
      customerId: formId(formData, "customerId"),
      status: "CONFIRMED",
      dueDate: dueDate ? new Date(`${dueDate}T00:00:00Z`) : null,
      notes: optionalFormText(formData, "notes"),
      items: {
        create: {
          productId: product.id,
          description: product.name,
          quantity: formNumber(formData, "quantity", { integer: true, positive: true }),
          unitPrice: product.manualPrice ?? product.suggestedPrice,
        },
      },
    },
  });
  revalidatePath("/(dashboard)", "layout");
}

export async function updateOrderStatus(formData: FormData) {
  await requireAuthenticatedUser();
  const business = await requirePrimaryBusiness();
  const status = formText(formData, "status", 30);
  if (!Object.values(OrderStatus).includes(status as OrderStatus)) throw new Error("Invalid status");
  await withBusinessTransaction(business.id, async tx => {
    const order = await tx.order.findFirst({
      where: { id: formId(formData, "orderId"), businessId: business.id },
      include: { items: { include: { productionJobs: true } } },
    });
    if (!order) throw new Error("Order not found");
    if (order.status === status) return;
    if (["CANCELLED", "COMPLETED"].includes(order.status)) {
      throw new Error("Los pedidos finalizados no pueden reabrirse.");
    }
    const jobs = order.items.flatMap(item => item.productionJobs);
    if (status === "CANCELLED" && jobs.some(job => ["QUEUED", "PRINTING", "PAUSED"].includes(job.status))) {
      throw new Error("Cancela primero los trabajos de producción pendientes.");
    }
    if (["READY", "COMPLETED"].includes(status) && (!order.items.length || order.items.some(item =>
      item.productionJobs.filter(job => job.status === "COMPLETED").reduce((sum, job) => sum + job.quantity, 0) < item.quantity,
    ))) {
      throw new Error("El pedido todavía tiene producción pendiente.");
    }
    if (status === "COMPLETED" && order.status !== "READY") {
      throw new Error("Solo se puede entregar un pedido listo.");
    }
    if (["PENDING", "CONFIRMED"].includes(status) && jobs.length) {
      throw new Error("Un pedido con producción no puede volver a ese estado.");
    }
    await tx.order.update({ where: { id: order.id }, data: { status: status as OrderStatus } });
  });
  revalidatePath("/(dashboard)", "layout");
  revalidatePath("/");
}
