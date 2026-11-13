import { Prisma } from "@/generated/prisma/client";
import { formatMoney, shortId } from "@/domain/operations/format";

export function paymentOrder(order: {
  id: string; customer: { name: string } | null;
  items: { unitPrice: Prisma.Decimal; quantity: number }[];
  payments: { amount: Prisma.Decimal }[];
}, currency: string) {
  const total = order.items.reduce((sum, item) => sum.plus(item.unitPrice.times(item.quantity)), new Prisma.Decimal(0));
  const paid = order.payments.reduce((sum, payment) => sum.plus(payment.amount), new Prisma.Decimal(0));
  const balance = total.minus(paid).toFixed(2);
  return { id: order.id, label: `PED-${shortId(order.id)} · ${order.customer?.name || "Sin cliente"}`, balance, balanceLabel: formatMoney(balance, currency) };
}
