"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { withBusinessTransaction } from "@/db/business-transaction";
import { requirePrimaryBusiness } from "@/db/primary-business";
import { formId, formNumber, formText, optionalFormText } from "@/domain/operations/form-values";
import { QuoteRequestStatus, QuoteStatus } from "@/generated/prisma/enums";
import { requireAuthenticatedUser } from "@/lib/auth/require-authenticated-user";
import { assertNotExpired, assertSafeQuoteAmounts, assertTransition, normalizeEmail, normalizePhone, quoteValidUntil, QuoteWorkflowError, validateContact } from "@/domain/quotes/workflow";
import { resolveQuoteCustomer } from "@/lib/quotes/customer";
import { getQuoteDetail } from "@/lib/quotes/queries";
import { renderQuotePdf } from "@/lib/quotes/pdf";
import { assertAdjustmentReason, assertOperableVersion, supersedePreviousVersion } from "@/lib/quotes/versions";
import { parseRequestItems } from "@/domain/quotes/request-items";

export type QuoteFormState = { status?: "error" | "success"; message?: string; quoteId?: string; revision?: number; savedNotes?: string };

function readContact(formData: FormData) {
  const contact = { name: formText(formData, "contactName", 140), email: optionalFormText(formData, "contactEmail", 200), phone: optionalFormText(formData, "contactPhone", 40) };
  validateContact(contact);
  return { contactName: contact.name, contactEmail: normalizeEmail(contact.email), contactPhone: normalizePhone(contact.phone) };
}

export async function createCustomer(formData: FormData) {
  await requireAuthenticatedUser();
  const business = await requirePrimaryBusiness();
  await withBusinessTransaction(business.id, tx => resolveQuoteCustomer(tx, business.id, {
    name: formText(formData, "name", 140), email: optionalFormText(formData, "email", 200), phone: optionalFormText(formData, "phone", 40),
  }));
  revalidatePath("/(dashboard)", "layout");
}

export async function createQuote(formData: FormData) {
  await requireAuthenticatedUser();
  const business = await requirePrimaryBusiness();
  const productIds = formData.getAll("productId");
  const quantities = formData.getAll("quantity");
  if (productIds.length !== quantities.length || quantities.some(value => typeof value !== "string")) {
    throw new QuoteWorkflowError("Revisa los productos y sus cantidades.");
  }
  let requestedItems: ReturnType<typeof parseRequestItems>;
  try {
    requestedItems = parseRequestItems(productIds.map((productId, index) => ({ productId, quantity: Number(quantities[index]) })));
  } catch (error) {
    throw new QuoteWorkflowError(error instanceof Error ? error.message : "Revisa los productos y sus cantidades.");
  }
  const quote = await withBusinessTransaction(business.id, async tx => {
    const items = [];
    for (const { productId, quantity } of requestedItems) {
      const product = await tx.product.findFirst({ where: { id: productId, businessId: business.id, isActive: true }, include: { images: { orderBy: [{ position: "asc" }, { id: "asc" }], take: 1 } } });
      if (!product) throw new QuoteWorkflowError("Uno de los productos ya no está disponible. Revisa la selección.");
      items.push({ productId: product.id, description: product.name, quantity, unitPrice: product.manualPrice ?? product.suggestedPrice, imagePath: product.images[0]?.storagePath, imageUrl: product.images[0]?.publicUrl });
    }
    const customerId = optionalFormText(formData, "customerId", 80);
    const customer = customerId ? await tx.customer.findFirst({ where: { id: customerId, businessId: business.id } }) : null;
    if (customerId && !customer) throw new QuoteWorkflowError("El cliente no pertenece a este negocio.");
    const contact = customer ? { contactName: customer.name, contactEmail: customer.email, contactPhone: customer.phone } : readContact(formData);
    assertSafeQuoteAmounts(items.map(item => ({ quantity: item.quantity, unitPrice: item.unitPrice.toString() })));
    return tx.quote.create({ data: {
      businessId: business.id, customerId: customer?.id, ...contact,
      validUntil: null, notes: optionalFormText(formData, "notes", 3000),
      items: { create: items },
      activity: { create: { label: "Cotización creada como borrador" } },
    } });
  });
  revalidatePath("/(dashboard)", "layout");
  return quote.id;
}

export async function updateQuoteStatus(formData: FormData) {
  await requireAuthenticatedUser();
  const business = await requirePrimaryBusiness();
  const status = formText(formData, "status", 20);
  if (!Object.values(QuoteStatus).includes(status as QuoteStatus)) throw new Error("Invalid status");
  const quoteId = formId(formData, "quoteId");
  // Rendering can involve image I/O. Do it before acquiring the business lock,
  // then verify the revision under that lock before committing the exact PDF.
  let issuedPdf: Buffer | undefined;
  let renderedRevision: number | undefined;
  let renderedValidUntil: Date | undefined;
  const issuedAt = new Date();
  if (status === "SENT") {
    const detail = await getQuoteDetail(quoteId, business.id);
    if (!detail) throw new QuoteWorkflowError("Cotización no encontrada.");
    if (detail.status === "DRAFT" && !detail.issuedAt) {
      assertAdjustmentReason(detail);
      validateContact({ name: detail.contactName ?? "", email: detail.contactEmail, phone: detail.contactPhone });
      renderedValidUntil = quoteValidUntil(issuedAt, detail.business.timezone);
      if (!detail.items.length || detail.items.some(item => item.unitPrice.lte(0))) throw new QuoteWorkflowError("Agrega productos con un precio mayor a cero antes de enviar.");
      assertSafeQuoteAmounts(detail.items.map(item => ({ quantity: item.quantity, unitPrice: item.unitPrice.toString() })));
      issuedPdf = await renderQuotePdf({ ...detail, validUntil: renderedValidUntil }, issuedAt, false);
      renderedRevision = detail.revision;
    }
  }
  await withBusinessTransaction(business.id, async tx => {
    const quote = await tx.quote.findFirst({ where: { id: quoteId, businessId: business.id }, include: { order: true, items: true, business: { select: { timezone: true } } } });
    if (!quote) throw new QuoteWorkflowError("Cotización no encontrada.");
    if (quote.order) throw new QuoteWorkflowError("No se puede cambiar una cotización que ya tiene pedido.");
    await assertOperableVersion(tx, business.id, quote);
    if (quote.status === status) return;
    assertTransition(quote.status, status as QuoteStatus);
    const expected = optionalFormText(formData, "revision", 20);
    if (expected && Number(expected) !== quote.revision) throw new QuoteWorkflowError("La cotización cambió en otra sesión. Recarga el detalle antes de continuar.");
    let customerId = quote.customerId;
    if (status === "SENT") {
      assertAdjustmentReason(quote);
      if (!quote.issuedAt && (!issuedPdf || renderedRevision !== quote.revision)) throw new QuoteWorkflowError("La cotización cambió mientras se generaba el PDF. Revisa y vuelve a enviarla.");
      assertNotExpired(quote.issuedAt ? quote.validUntil : renderedValidUntil ?? null, new Date(), quote.business.timezone);
    }
    if (status === "ACCEPTED") {
      assertNotExpired(quote.validUntil, new Date(), quote.business.timezone);
      const customer = await resolveQuoteCustomer(tx, business.id, { name: quote.contactName ?? "", email: quote.contactEmail, phone: quote.contactPhone }, quote.customerId ?? optionalFormText(formData, "customerId", 80));
      customerId = customer.id;
    }
    const labels = { SENT: "Cotización marcada como enviada · PDF original conservado", ACCEPTED: "Aceptada por el cliente · cliente vinculado", REJECTED: "Propuesta rechazada por el cliente", EXPIRED: "Cotización marcada como vencida", DRAFT: "Borrador" };
    if (status === "SENT" && !quote.issuedAt) await supersedePreviousVersion(tx, business.id, quote, issuedAt);
    await tx.quote.update({ where: { id: quote.id }, data: {
      status: status as QuoteStatus, customerId, revision: { increment: 1 },
      ...(status === "SENT" && !quote.issuedAt ? { issuedPdf: new Uint8Array(issuedPdf!), issuedAt, validUntil: renderedValidUntil } : {}),
      activity: { create: { label: labels[status as QuoteStatus] } },
    } });
  });
  revalidatePath("/(dashboard)", "layout");
}

export async function issueQuotePdf(formData: FormData) {
  await requireAuthenticatedUser();
  const business = await requirePrimaryBusiness();
  const quoteId = formId(formData, "quoteId");
  const detail = await getQuoteDetail(quoteId, business.id);
  if (!detail) throw new QuoteWorkflowError("Cotización no encontrada.");
  if (detail.issuedAt) return;
  if (detail.status !== "DRAFT") throw new QuoteWorkflowError("Solo se puede emitir el PDF de un borrador.");
  assertAdjustmentReason(detail);
  const revision = formNumber(formData, "revision", { integer: true, positive: true });
  if (detail.revision !== revision) throw new QuoteWorkflowError("La cotización cambió. Recarga antes de generar el PDF definitivo.");
  validateContact({ name: detail.contactName ?? "", email: detail.contactEmail, phone: detail.contactPhone });
  const issuedAt = new Date();
  const validUntil = quoteValidUntil(issuedAt, detail.business.timezone);
  if (!detail.items.length || detail.items.some(item => item.unitPrice.lte(0))) throw new QuoteWorkflowError("Agrega productos con un precio mayor a cero antes de generar el PDF definitivo.");
  assertSafeQuoteAmounts(detail.items.map(item => ({ quantity: item.quantity, unitPrice: item.unitPrice.toString() })));
  const pdf = await renderQuotePdf({ ...detail, validUntil }, issuedAt, false);
  await withBusinessTransaction(business.id, async tx => {
    const current = await tx.quote.findFirst({ where: { id: quoteId, businessId: business.id } });
    if (!current) throw new QuoteWorkflowError("Cotización no encontrada.");
    if (current.issuedAt) return;
    if (current.status !== "DRAFT" || current.revision !== revision) throw new QuoteWorkflowError("La cotización cambió mientras se generaba el PDF. Revisa y vuelve a intentarlo.");
    await assertOperableVersion(tx, business.id, current);
    assertAdjustmentReason(current);
    await supersedePreviousVersion(tx, business.id, current, issuedAt);
    await tx.quote.update({ where: { id: current.id }, data: {
      issuedPdf: new Uint8Array(pdf), issuedAt, validUntil, revision: { increment: 1 },
      activity: { create: { label: "PDF definitivo generado y conservado · pendiente de envío" } },
    } });
  });
  revalidatePath("/(dashboard)", "layout");
}

export async function convertQuoteToOrder(formData: FormData) {
  await requireAuthenticatedUser();
  const business = await requirePrimaryBusiness();
  const quoteId = formId(formData, "quoteId");
  await withBusinessTransaction(business.id, async tx => {
    const quote = await tx.quote.findFirst({
      where: { id: quoteId, businessId: business.id, status: "ACCEPTED" },
      include: { items: true, order: true, nextVersion: { select: { id: true, issuedAt: true } } },
    });
    if (!quote) throw new QuoteWorkflowError("Solo se pueden convertir cotizaciones aceptadas.");
    if (quote.order) return;
    await assertOperableVersion(tx, business.id, quote);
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
    await tx.quote.update({ where: { id: quote.id }, data: { activity: { create: { label: "Pedido creado desde la cotización aceptada" } } } });
    if (quote.nextVersion && !quote.nextVersion.issuedAt) {
      await tx.quote.update({ where: { id: quote.nextVersion.id }, data: { status: "EXPIRED", revision: { increment: 1 }, activity: { create: { label: "Recotización cerrada: se creó un pedido con la propuesta anterior" } } } });
    }
  });
  revalidatePath("/(dashboard)", "layout");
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
  revalidatePath("/(dashboard)", "layout");
}

export async function convertQuoteRequest(formData: FormData) {
  await requireAuthenticatedUser();
  const business = await requirePrimaryBusiness();
  const requestId = formId(formData, "requestId");
  const quoteId = await withBusinessTransaction(business.id, async (tx) => {
    const request = await tx.quoteRequest.findFirst({
      where: { id: requestId, businessId: business.id },
      include: { items: { orderBy: { position: "asc" }, include: { product: { include: { images: { orderBy: [{ position: "asc" }, { id: "asc" }], take: 1 } } } } }, quote: { select: { id: true } } },
    });
    if (!request) throw new QuoteWorkflowError("Solicitud no encontrada.");
    if (request.status === "CONVERTED") return request.quote?.id;
    if (request.status === "CLOSED") throw new QuoteWorkflowError("La solicitud está cerrada.");
    if (!request.items.length && !request.ideaQuantity) throw new QuoteWorkflowError("La solicitud no tiene productos.");
    const quote = await tx.quote.create({
      data: {
        businessId: business.id,
        requestId: request.id,
        contactName: request.name, contactEmail: normalizeEmail(request.email), contactPhone: normalizePhone(request.phone),
        originalMessage: [request.message, ...request.items.filter(item => item.message).map(item => `${item.product.name} (${item.quantity} unidades): ${item.message}`)].filter(Boolean).join("\n\n") || null,
        activity: { create: { label: "Borrador creado desde una solicitud del catálogo" } },
        items: {
          create: request.ideaQuantity ? [{ description: "Idea personalizada", quantity: request.ideaQuantity, unitPrice: 0 }] : request.items.map(item => ({
            productId: item.product.id,
            description: item.product.name,
            quantity: item.quantity,
            unitPrice: item.product.manualPrice ?? item.product.suggestedPrice,
            imagePath: item.product.images[0]?.storagePath,
            imageUrl: item.product.images[0]?.publicUrl,
          })),
        },
      },
    });
    await tx.quoteRequest.update({ where: { id: request.id }, data: { status: "CONVERTED" } });
    return quote.id;
  });
  revalidatePath("/(dashboard)", "layout");
  return quoteId;
}

export async function saveQuote(formData: FormData) {
  await requireAuthenticatedUser();
  const business = await requirePrimaryBusiness();
  const revision = await withBusinessTransaction(business.id, async tx => {
    const quote = await tx.quote.findFirst({ where: { id: formId(formData, "quoteId"), businessId: business.id }, include: { items: true } });
    if (!quote) throw new QuoteWorkflowError("Cotización no encontrada.");
    if (quote.status !== "DRAFT" || quote.issuedAt) throw new QuoteWorkflowError("La propuesta ya fue enviada o su PDF fue emitido. Su contenido comercial no puede modificarse.");
    await assertOperableVersion(tx, business.id, quote);
    if (quote.revision !== formNumber(formData, "revision", { integer: true, positive: true })) throw new QuoteWorkflowError("Hay cambios de otra sesión. Recarga antes de guardar para no sobrescribirlos.");
    const ids = formData.getAll("itemId").map(String);
    if (ids.length !== quote.items.length || new Set(ids).size !== ids.length || ids.some(id => !quote.items.some(item => item.id === id))) throw new QuoteWorkflowError("Los productos de la cotización no son válidos.");
    const amounts: { quantity: number; unitPrice: number }[] = [];
    for (const item of quote.items) {
      const price = formNumber(formData, `price-${item.id}`, { decimalPlaces: 2, positive: true });
      const quantity = formNumber(formData, `quantity-${item.id}`, { integer: true, positive: true });
      if (price > 9999999999.99 || quantity > 1000000) throw new QuoteWorkflowError("El precio o la cantidad supera el límite permitido.");
      amounts.push({ quantity, unitPrice: price });
      const product = item.productId ? await tx.product.findFirst({ where: { id: item.productId, businessId: business.id }, include: { images: { orderBy: [{ position: "asc" }, { id: "asc" }], take: 1 } } }) : null;
      await tx.quoteItem.update({ where: { id: item.id }, data: {
        description: formText(formData, `description-${item.id}`, 240), quantity, unitPrice: price.toFixed(2),
        imagePath: product?.images[0]?.storagePath ?? null, imageUrl: product?.images[0]?.publicUrl ?? null,
      } });
    }
    assertSafeQuoteAmounts(amounts);
    await tx.quote.update({ where: { id: quote.id }, data: {
      ...readContact(formData), validUntil: null, notes: optionalFormText(formData, "notes", 3000),
      deliveryTerms: optionalFormText(formData, "deliveryTerms", 2000), paymentTerms: optionalFormText(formData, "paymentTerms", 2000),
      adjustmentReason: quote.previousVersionId ? optionalFormText(formData, "adjustmentReason", 3000) : null,
      revision: { increment: 1 }, activity: { create: { label: "Propuesta y condiciones actualizadas" } },
    } });
    return quote.revision + 1;
  });
  revalidatePath("/(dashboard)", "layout");
  return revision;
}

export async function requote(formData: FormData) {
  await requireAuthenticatedUser();
  const business = await requirePrimaryBusiness();
  const id = await withBusinessTransaction(business.id, async tx => {
    const source = await tx.quote.findFirst({ where: { id: formId(formData, "quoteId"), businessId: business.id }, include: { items: true, nextVersion: { select: { id: true } } } });
    if (!source) throw new QuoteWorkflowError("Cotización no encontrada.");
    await assertOperableVersion(tx, business.id, source);
    if (source.nextVersion) return source.nextVersion.id;
    if (!(source.status === "SENT" || source.status === "ACCEPTED" || (source.status === "DRAFT" && source.issuedAt))) throw new QuoteWorkflowError("Solo puedes recotizar una propuesta emitida, enviada o aceptada sin pedido.");
    if (!source.items.length) throw new QuoteWorkflowError("La cotización no tiene productos.");
    const created = await tx.quote.create({ data: {
      businessId: business.id, rootQuoteId: source.rootQuoteId ?? source.id, previousVersionId: source.id, versionNumber: source.versionNumber + 1,
      customerId: source.customerId, contactName: source.contactName, contactEmail: source.contactEmail, contactPhone: source.contactPhone,
      notes: source.notes, originalMessage: source.originalMessage, deliveryTerms: source.deliveryTerms, paymentTerms: source.paymentTerms,
      // No acceptance, issued PDF, expiry, private notes or request link is inherited.
      status: "DRAFT", items: { create: source.items.map(item => ({ productId: item.productId, description: item.description, quantity: item.quantity, unitPrice: item.unitPrice, imagePath: item.imagePath, imageUrl: item.imageUrl })) },
      activity: { create: { label: `Versión ${source.versionNumber + 1} creada para recotizar · requiere nueva aceptación del cliente` } },
    } });
    await tx.quote.update({ where: { id: source.id }, data: { activity: { create: { label: "Nuevo borrador de recotización preparado · esta propuesta se conserva hasta emitir la nueva" } } } });
    return created.id;
  });
  revalidatePath("/(dashboard)", "layout");
  return id;
}

export async function saveQuoteInternalNotes(formData: FormData) {
  await requireAuthenticatedUser();
  const business = await requirePrimaryBusiness();
  const notes = optionalFormText(formData, "internalNotes", 5000) ?? "";
  await withBusinessTransaction(business.id, async tx => {
    const quote = await tx.quote.findFirst({ where: { id: formId(formData, "quoteId"), businessId: business.id } });
    if (!quote) throw new QuoteWorkflowError("Cotización no encontrada.");
    // Compare the exact baseline, not a refreshed prop that could hide a conflict.
    if ((quote.internalNotes ?? "") !== (optionalFormText(formData, "originalNotes", 5000) ?? "")) throw new QuoteWorkflowError("Otro usuario modificó las notas. Recarga y revisa sus cambios antes de guardar.");
    await tx.quote.update({ where: { id: quote.id }, data: { internalNotes: notes || null, activity: { create: { label: "Notas internas actualizadas" } } } });
  });
  revalidatePath("/(dashboard)", "layout");
  return notes;
}

// One stateful entry point keeps validation errors inside the form, rather than
// replacing the page with an error boundary and losing the operator's work.
export async function submitQuoteAction(_state: QuoteFormState, formData: FormData): Promise<QuoteFormState> {
  await requireAuthenticatedUser();
  let quoteId: string | undefined;
  let revision: number | undefined;
  let savedNotes: string | undefined;
  try {
    const intent = formText(formData, "intent", 30);
    if (intent === "prepare") quoteId = await convertQuoteRequest(formData);
    else if (intent === "requote") quoteId = await requote(formData);
    else if (intent === "create") quoteId = await createQuote(formData);
    else if (intent === "save") revision = await saveQuote(formData);
    else if (intent === "notes") savedNotes = await saveQuoteInternalNotes(formData);
    else if (intent === "issue") await issueQuotePdf(formData);
    else if (intent === "status") await updateQuoteStatus(formData);
    else if (intent === "order") await convertQuoteToOrder(formData);
    else if (intent === "request-status") await updateQuoteRequestStatus(formData);
    else throw new QuoteWorkflowError("Acción no disponible.");
  } catch (error) {
    if (error instanceof QuoteWorkflowError) return { ..._state, status: "error", message: error.message };
    console.error("Quote action failed", error);
    return { ..._state, status: "error", message: "No se pudo completar la acción. Revisa los campos y vuelve a intentarlo." };
  }
  if (quoteId) redirect(`/cotizaciones/${quoteId}`);
  return { ..._state, status: "success", message: "Cambios guardados correctamente.", ...(revision !== undefined ? { revision } : {}), ...(savedNotes !== undefined ? { savedNotes } : {}) };
}
