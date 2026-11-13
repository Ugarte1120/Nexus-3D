"use server";

import { revalidatePath } from "next/cache";
import { getPrisma } from "@/db/client";
import { withBusinessTransaction } from "@/db/business-transaction";
import { requirePrimaryBusiness } from "@/db/primary-business";
import { formId, formNumber, formText, formUuid, optionalFormText } from "@/domain/operations/form-values";
import { Prisma } from "@/generated/prisma/client";
import { requireAuthenticatedUser } from "@/lib/auth/require-authenticated-user";

export async function addPayment(formData: FormData) {
  await requireAuthenticatedUser();
  const business = await requirePrimaryBusiness();
  const orderId = formId(formData, "orderId");
  const requestId = formUuid(formData, "requestId");
  const amount = new Prisma.Decimal(formNumber(formData, "amount", { positive: true, decimalPlaces: 2 }).toString());
  const note = optionalFormText(formData, "note");
  await withBusinessTransaction(business.id, async tx => {
    const existing = await tx.payment.findUnique({ where: { requestId }, include: { order: true } });
    if (existing) {
      if (existing.order.businessId !== business.id || existing.orderId !== orderId || !existing.amount.equals(amount) || existing.note !== note) {
        throw new Error("La referencia de cobro ya se utilizó con otros datos.");
      }
      return;
    }
    const order = await tx.order.findFirst({
      where: { id: orderId, businessId: business.id },
      include: { items: true, payments: true },
    });
    if (!order) throw new Error("Order not found");
    if (order.status === "CANCELLED") throw new Error("No se puede cobrar un pedido cancelado.");
    const total = order.items.reduce(
      (sum, item) => sum.plus(item.unitPrice.times(item.quantity)),
      new Prisma.Decimal(0),
    );
    const paid = order.payments.reduce((sum, payment) => sum.plus(payment.amount), new Prisma.Decimal(0));
    if (amount.greaterThan(total.minus(paid))) {
      throw new Error("El cobro supera el saldo pendiente del pedido.");
    }
    await tx.payment.create({
      data: { orderId, requestId, amount: amount.toString(), note },
    });
  });
  revalidatePath("/finanzas");
  revalidatePath("/pedidos");
  revalidatePath(`/pedidos/${orderId}`);
  revalidatePath("/");
}

export async function addExpense(formData: FormData) {
  await requireAuthenticatedUser();
  const business = await requirePrimaryBusiness();
  await getPrisma().expense.create({
    data: {
      businessId: business.id,
      category: formText(formData, "category", 80),
      description: formText(formData, "description", 200),
      amount: formNumber(formData, "amount", { positive: true }).toString(),
    },
  });
  revalidatePath("/finanzas");
  revalidatePath("/");
}
