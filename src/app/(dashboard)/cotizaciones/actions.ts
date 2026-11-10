"use server";

import { revalidatePath } from "next/cache";
import { getPrisma } from "@/db/client";
import { withBusinessTransaction } from "@/db/business-transaction";
import { requirePrimaryBusiness } from "@/db/primary-business";
import { formId, formNumber, formText, optionalFormText } from "@/domain/operations/form-values";
import { QuoteRequestStatus, QuoteStatus } from "@/generated/prisma/enums";
import { requireAuthenticatedUser } from "@/lib/auth/require-authenticated-user";

export async function createCustomer(formData: FormData) {
  await requireAuthenticatedUser();
  const business = await requirePrimaryBusiness();
  await getPrisma().customer.create({
    data: {
      businessId: business.id,
      name: formText(formData, "name", 140),
      email: optionalFormText(formData, "email", 200),
      phone: optionalFormText(formData, "phone", 40),
      notes: optionalFormText(formData, "notes"),
    },
  });
  revalidatePath("/cotizaciones");
}

export async function createQuote(formData: FormData) {
  await requireAuthenticatedUser();
  const business = await requirePrimaryBusiness();
  const prisma = getPrisma();
  const productId = formId(formData, "productId");
  const product = await prisma.product.findFirst({
    where: { id: productId, businessId: business.id, isActive: true },
  });
  if (!product) throw new Error("Product not found");
  const quantity = formNumber(formData, "quantity", { integer: true, positive: true });
  const validUntilRaw = optionalFormText(formData, "validUntil", 20);

  await prisma.quote.create({
    data: {
      businessId: business.id,
      customerId: formId(formData, "customerId"),
      validUntil: validUntilRaw ? new Date(`${validUntilRaw}T00:00:00Z`) : null,
      notes: optionalFormText(formData, "notes"),
      items: {
        create: {
          productId: product.id,
          description: product.name,
          quantity,
          unitPrice: product.suggestedPrice,
        },
      },
    },
  });
  revalidatePath("/cotizaciones");
}

export async function updateQuoteStatus(formData: FormData) {
  await requireAuthenticatedUser();
  const business = await requirePrimaryBusiness();
  const status = formText(formData, "status", 20);
  if (!Object.values(QuoteStatus).includes(status as QuoteStatus)) throw new Error("Invalid status");
  await withBusinessTransaction(business.id, async tx => {
    const quote = await tx.quote.findFirst({ where: { id: formId(formData, "quoteId"), businessId: business.id }, include: { order: true } });
    if (!quote) throw new Error("Quote not found");
    if (quote.order && quote.status !== status) throw new Error("No se puede cambiar una cotización que ya tiene pedido.");
    await tx.quote.update({ where: { id: quote.id }, data: { status: status as QuoteStatus } });
  });
  revalidatePath("/cotizaciones");
}

export async function convertQuoteToOrder(formData: FormData) {
  await requireAuthenticatedUser();
  const business = await requirePrimaryBusiness();
  const quoteId = formId(formData, "quoteId");
  await withBusinessTransaction(business.id, async tx => {
    const quote = await tx.quote.findFirst({
      where: { id: quoteId, businessId: business.id, status: "ACCEPTED" },
      include: { items: true, order: true },
    });
    if (!quote) throw new Error("Only accepted quotes can be converted");
    if (quote.order) return;
    await tx.order.create({
      data: {
        businessId: business.id,
        customerId: quote.customerId,
        quoteId: quote.id,
        status: "CONFIRMED",
        notes: quote.notes,
        items: {
          create: quote.items.map((item) => ({
            productId: item.productId,
            description: item.description,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
          })),
        },
      },
    });
  });
  revalidatePath("/cotizaciones");
  revalidatePath("/pedidos");
}

export async function updateQuoteRequestStatus(formData: FormData) {
  await requireAuthenticatedUser();
  const business = await requirePrimaryBusiness();
  const status = formText(formData, "status", 20);
  if (!Object.values(QuoteRequestStatus).includes(status as QuoteRequestStatus)) {
    throw new Error("Invalid request status");
  }
  await withBusinessTransaction(business.id, async tx => {
    const request = await tx.quoteRequest.findFirst({ where: { id: formId(formData, "requestId"), businessId: business.id } });
    if (!request) throw new Error("Quote request not found");
    if (request.status === status) return;
    if (status === "CONVERTED" || request.status === "CONVERTED") throw new Error("Una solicitud convertida no puede reabrirse. Usa Crear cotización para convertirla.");
    await tx.quoteRequest.update({ where: { id: request.id }, data: { status: status as QuoteRequestStatus } });
  });
  revalidatePath("/cotizaciones");
}

export async function convertQuoteRequest(formData: FormData) {
  await requireAuthenticatedUser();
  const business = await requirePrimaryBusiness();
  const requestId = formId(formData, "requestId");
  await withBusinessTransaction(business.id, async (tx) => {
    const request = await tx.quoteRequest.findFirst({
      where: { id: requestId, businessId: business.id },
      include: { product: true },
    });
    if (!request) throw new Error("Quote request not found");
    if (request.status === "CONVERTED") return;
    if (request.status === "CLOSED") throw new Error("La solicitud está cerrada.");
    let customer = await tx.customer.findFirst({
      where: {
        businessId: business.id,
        OR: [
          ...(request.email ? [{ email: request.email }] : []),
          ...(request.phone ? [{ phone: request.phone }] : []),
        ],
      },
    });
    customer ??= await tx.customer.create({
      data: {
        businessId: business.id,
        name: request.name,
        email: request.email,
        phone: request.phone,
        notes: "Creado desde una solicitud del catálogo público.",
      },
    });
    await tx.quote.create({
      data: {
        businessId: business.id,
        customerId: customer.id,
        notes: request.message,
        items: {
          create: {
            productId: request.product.id,
            description: request.product.name,
            quantity: request.quantity,
            unitPrice: request.product.suggestedPrice,
          },
        },
      },
    });
    await tx.quoteRequest.update({ where: { id: request.id }, data: { status: "CONVERTED" } });
  });
  revalidatePath("/cotizaciones");
}
