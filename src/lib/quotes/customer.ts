import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { matchCustomer, normalizeEmail, normalizePhone, QuoteWorkflowError, validateContact } from "@/domain/quotes/workflow";

export async function resolveQuoteCustomer(
  tx: Prisma.TransactionClient,
  businessId: string,
  contact: { name: string; email: string | null; phone: string | null },
  linkedCustomerId?: string | null,
) {
  if (linkedCustomerId) {
    const linked = await tx.customer.findFirst({ where: { id: linkedCustomerId, businessId } });
    if (!linked) throw new QuoteWorkflowError("El cliente seleccionado no está disponible en este negocio.");
    return linked;
  }
  validateContact(contact);
  const customers = await tx.customer.findMany({ where: { businessId }, select: { id: true, email: true, phone: true } });
  const existing = matchCustomer(customers, contact);
  if (existing) return existing;
  return tx.customer.create({ data: {
    businessId, name: contact.name.trim(), email: normalizeEmail(contact.email), phone: normalizePhone(contact.phone),
    notes: "Creado automáticamente al aceptar una cotización.",
  } });
}
