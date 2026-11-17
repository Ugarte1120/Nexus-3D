import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Prisma } from "@/generated/prisma/client";

const mocks = vi.hoisted(() => ({
  auth: vi.fn(), render: vi.fn(), detail: vi.fn(), transaction: vi.fn(),
  tx: {
    $queryRaw: vi.fn(),
    quote: { findFirst: vi.fn(), create: vi.fn(), update: vi.fn() },
    quoteItem: { update: vi.fn() },
    quoteRequest: { findFirst: vi.fn(), update: vi.fn() },
    product: { findFirst: vi.fn() },
    customer: { findMany: vi.fn(), findFirst: vi.fn(), create: vi.fn() },
    order: { create: vi.fn(), findFirst: vi.fn() },
  },
}));
vi.mock("@/db/client", () => ({ getPrisma: () => ({ $transaction: mocks.transaction }) }));
vi.mock("@/db/primary-business", () => ({ requirePrimaryBusiness: async () => ({ id: "business" }) }));
vi.mock("@/lib/auth/require-authenticated-user", () => ({ requireAuthenticatedUser: mocks.auth }));
vi.mock("@/lib/quotes/pdf", () => ({ renderQuotePdf: mocks.render }));
vi.mock("@/lib/quotes/queries", () => ({ getQuoteDetail: mocks.detail }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));

import { convertQuoteRequest, convertQuoteToOrder, createQuote, issueQuotePdf, requote, saveQuote, saveQuoteInternalNotes, submitQuoteAction, updateQuoteStatus } from "./actions";

const form = (values: Record<string, string>) => {
  const data = new FormData(); Object.entries(values).forEach(([key, value]) => data.set(key, value)); return data;
};
const quote = (status = "SENT") => ({
  id: "quote", businessId: "business", status, revision: 1, customerId: null, order: null,
  rootQuoteId: null, previousVersionId: null, versionNumber: 1, supersededAt: null, adjustmentReason: null,
  validUntil: null, contactName: "Client", contactEmail: "client@example.com", contactPhone: "525512345678", internalNotes: null,
  business: { timezone: "America/Mexico_City" }, items: [{ id: "item", productId: "product", description: "Product", quantity: 2, unitPrice: new Prisma.Decimal("10.25") }],
});
const statusForm = (status = "ACCEPTED") => form({ quoteId: "quote", status, revision: "1" });
const editForm = () => form({ quoteId: "quote", revision: "1", itemId: "item", "description-item": "Custom product", "price-item": "12.50", "quantity-item": "3", contactName: "Client", contactEmail: "client@example.com", notes: "Public observation", paymentTerms: "50% deposit" });

afterEach(() => vi.useRealTimers());

beforeEach(() => {
  vi.resetAllMocks();
  let queue: Promise<unknown> = Promise.resolve();
  mocks.transaction.mockImplementation(work => { const next = queue.then(() => work(mocks.tx)); queue = next.catch(() => undefined); return next; });
  mocks.tx.$queryRaw.mockResolvedValue([{ id: "business" }]);
  mocks.tx.quote.findFirst.mockResolvedValue(quote());
  mocks.tx.quote.update.mockResolvedValue({});
  mocks.tx.order.findFirst.mockResolvedValue(null);
  mocks.tx.customer.findMany.mockResolvedValue([]);
  mocks.tx.customer.create.mockResolvedValue({ id: "customer" });
  mocks.tx.product.findFirst.mockResolvedValue({ id: "product", name: "Product", suggestedPrice: new Prisma.Decimal(10), images: [] });
  mocks.tx.quote.create.mockResolvedValue({ id: "quote" });
  mocks.render.mockResolvedValue(Buffer.from("%PDF-original"));
});

describe("internal multi-product quote creation", () => {
  function creationForm(items = [{ productId: "first", quantity: "2" }, { productId: "second", quantity: "5" }]) {
    const data = form({ contactName: "Prospect", contactEmail: "prospect@example.com" });
    for (const item of items) { data.append("productId", item.productId); data.append("quantity", item.quantity); }
    return data;
  }

  it("creates every selected product with its own quantity and catalog snapshot", async () => {
    mocks.tx.product.findFirst.mockImplementation(async ({ where }) => ({ id: where.id, name: `Product ${where.id}`, suggestedPrice: new Prisma.Decimal(where.id === "first" ? 10 : 25), images: [{ storagePath: `${where.id}.jpg`, publicUrl: `https://example.com/${where.id}.jpg` }] }));
    expect(await createQuote(creationForm())).toBe("quote");
    expect(mocks.tx.quote.create.mock.calls[0][0].data.items.create).toEqual([
      expect.objectContaining({ productId: "first", description: "Product first", quantity: 2, unitPrice: new Prisma.Decimal(10), imagePath: "first.jpg" }),
      expect.objectContaining({ productId: "second", description: "Product second", quantity: 5, unitPrice: new Prisma.Decimal(25), imagePath: "second.jpg" }),
    ]);
    expect(mocks.tx.product.findFirst).toHaveBeenCalledTimes(2);
    for (const [query] of mocks.tx.product.findFirst.mock.calls) expect(query.where).toMatchObject({ businessId: "business", isActive: true });
    expect(mocks.tx.customer.create).not.toHaveBeenCalled();
  });

  it("still creates a single-product quote", async () => {
    await createQuote(creationForm([{ productId: "product", quantity: "3" }]));
    expect(mocks.tx.quote.create.mock.calls[0][0].data.items.create).toEqual([expect.objectContaining({ productId: "product", quantity: 3 })]);
  });
  it("uses the manual catalog price in new quote snapshots", async () => {
    mocks.tx.product.findFirst.mockResolvedValue({ id: "product", name: "Custom", suggestedPrice: new Prisma.Decimal(10), manualPrice: new Prisma.Decimal(25), images: [] });
    await createQuote(creationForm([{ productId: "product", quantity: "1" }]));
    expect(mocks.tx.quote.create.mock.calls[0][0].data.items.create).toEqual([expect.objectContaining({ unitPrice: new Prisma.Decimal(25) })]);
  });

  it.each(["0", "-1", "1.5", "1000001", "", "invalid"])("rejects invalid quantities (%s) without writing a quote", async quantity => {
    await expect(createQuote(creationForm([{ productId: "first", quantity }]))).rejects.toThrow("cantidad");
    expect(mocks.tx.quote.create).not.toHaveBeenCalled();
  });

  it("rejects empty, duplicate, oversized and mismatched lists", async () => {
    await expect(createQuote(creationForm([]))).rejects.toThrow("1 y 30");
    await expect(createQuote(creationForm([{ productId: "first", quantity: "1" }, { productId: "first", quantity: "2" }]))).rejects.toThrow("repetidos");
    await expect(createQuote(creationForm(Array.from({ length: 31 }, (_, index) => ({ productId: `product-${index}`, quantity: "1" }))))).rejects.toThrow("1 y 30");
    const mismatched = creationForm(); mismatched.append("quantity", "3");
    await expect(createQuote(mismatched)).rejects.toThrow("cantidades");
    expect(mocks.tx.quote.create).not.toHaveBeenCalled();
  });

  it("does not partially create a quote if any product is unavailable", async () => {
    mocks.tx.product.findFirst.mockResolvedValueOnce({ id: "first", name: "First", suggestedPrice: new Prisma.Decimal(10), images: [] }).mockResolvedValueOnce(null);
    await expect(createQuote(creationForm())).rejects.toThrow("no está disponible");
    expect(mocks.tx.quote.create).not.toHaveBeenCalled();
  });

  it("returns useful validation feedback through the action", async () => {
    const data = creationForm([]); data.set("intent", "create");
    expect(await submitQuoteAction({}, data)).toMatchObject({ status: "error", message: "Selecciona entre 1 y 30 productos para tu cotización." });
  });
});

describe("prospect-first quotation acceptance", () => {
  it("does not create or even search for a customer while preparing a request", async () => {
    mocks.tx.quoteRequest.findFirst.mockResolvedValue({ id: "request", status: "NEW", name: "Client", email: " CLIENT@Example.com ", phone: "+52 55 1234 5678", message: "Original request", items: [{ quantity: 2, message: null, product: { id: "product", name: "Product", suggestedPrice: 10, images: [] } }] });
    expect(await convertQuoteRequest(form({ requestId: "request" }))).toBe("quote");
    expect(mocks.tx.customer.create).not.toHaveBeenCalled();
    expect(mocks.tx.customer.findMany).not.toHaveBeenCalled();
    expect(mocks.tx.quote.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ requestId: "request", contactEmail: "client@example.com", originalMessage: "Original request" }) }));
    expect(mocks.tx.quote.create.mock.calls[0][0].data.customerId).toBeUndefined();
    expect(mocks.tx.quote.create.mock.calls[0][0].data.notes).toBeUndefined();
  });
  it("returns the same quote on request conversion retries", async () => {
    mocks.tx.quoteRequest.findFirst.mockResolvedValue({ status: "CONVERTED", quote: { id: "existing" } });
    expect(await convertQuoteRequest(form({ requestId: "request" }))).toBe("existing");
    expect(mocks.tx.quote.create).not.toHaveBeenCalled();
  });
  it("converts every requested product and preserves per-product instructions", async () => {
    mocks.tx.quoteRequest.findFirst.mockResolvedValue({ id: "request", status: "NEW", name: "Client", phone: "5512345678", message: "Deliver together", items: [
      { quantity: 2, message: "Blue", product: { id: "first", name: "First", suggestedPrice: 10, images: [{ storagePath: "image.jpg", publicUrl: "https://example.com/image.jpg" }] } },
      { quantity: 5, message: "With a name", product: { id: "second", name: "Second", suggestedPrice: 20, images: [] } },
    ] });
    await convertQuoteRequest(form({ requestId: "request" }));
    const data = mocks.tx.quote.create.mock.calls[0][0].data;
    expect(data.items.create).toEqual([
      expect.objectContaining({ productId: "first", quantity: 2, unitPrice: 10, imagePath: "image.jpg" }),
      expect.objectContaining({ productId: "second", quantity: 5, unitPrice: 20 }),
    ]);
    expect(data.originalMessage).toBe("Deliver together\n\nFirst (2 unidades): Blue\n\nSecond (5 unidades): With a name");
    expect(mocks.tx.quoteRequest.update).toHaveBeenCalledWith({ where: { id: "request" }, data: { status: "CONVERTED" } });
  });
  it("does not convert an empty request", async () => {
    mocks.tx.quoteRequest.findFirst.mockResolvedValue({ status: "NEW", items: [] });
    await expect(convertQuoteRequest(form({ requestId: "request" }))).rejects.toThrow("no tiene productos");
    expect(mocks.tx.quote.create).not.toHaveBeenCalled();
  });
  it("prepares a custom idea as an editable manual item without inventing a product or price", async () => {
    mocks.tx.quoteRequest.findFirst.mockResolvedValue({ id: "request", status: "NEW", name: "Client", phone: "5512345678", message: "Lamp shaped like a moon", ideaQuantity: 4, items: [] });
    expect(await convertQuoteRequest(form({ requestId: "request" }))).toBe("quote");
    const data = mocks.tx.quote.create.mock.calls[0][0].data;
    expect(data.items.create).toEqual([{ description: "Idea personalizada", quantity: 4, unitPrice: 0 }]);
    expect(data.originalMessage).toBe("Lamp shaped like a moon");
    expect(data.requestId).toBe("request");
    expect(mocks.tx.customer.create).not.toHaveBeenCalled();
  });
  it("creates and links a new customer inside the acceptance transaction", async () => {
    await updateQuoteStatus(statusForm());
    expect(mocks.tx.customer.create).toHaveBeenCalledWith({ data: expect.objectContaining({ businessId: "business", name: "Client", email: "client@example.com", phone: "525512345678" }) });
    expect(mocks.tx.quote.update).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ status: "ACCEPTED", customerId: "customer" }) }));
    expect(mocks.tx.customer.create.mock.invocationCallOrder[0]).toBeGreaterThan(mocks.tx.$queryRaw.mock.invocationCallOrder[0]);
  });
  it("reuses a normalized phone match without overwriting existing details", async () => {
    mocks.tx.customer.findMany.mockResolvedValue([{ id: "existing", email: "other@example.com", phone: "+52 (55) 1234-5678" }]);
    await updateQuoteStatus(statusForm());
    expect(mocks.tx.customer.create).not.toHaveBeenCalled();
    expect(mocks.tx.quote.update.mock.calls[0][0].data.customerId).toBe("existing");
    expect(mocks.tx.customer.findMany.mock.calls[0][0].where).toEqual({ businessId: "business" });
  });
  it("requires review for conflicting channels and leaves acceptance unchanged", async () => {
    mocks.tx.customer.findMany.mockResolvedValue([{ id: "a", email: "client@example.com", phone: null }, { id: "b", email: null, phone: "525512345678" }]);
    await expect(updateQuoteStatus(statusForm())).rejects.toThrow("varios clientes");
    expect(mocks.tx.quote.update).not.toHaveBeenCalled();
    expect(mocks.tx.customer.create).not.toHaveBeenCalled();
  });
  it("allows explicit conflict resolution only within the business", async () => {
    const data = statusForm(); data.set("customerId", "selected");
    mocks.tx.customer.findFirst.mockResolvedValue(null);
    await expect(updateQuoteStatus(data)).rejects.toThrow("negocio");
    expect(mocks.tx.quote.update).not.toHaveBeenCalled();
    mocks.tx.customer.findFirst.mockResolvedValue({ id: "selected" });
    await updateQuoteStatus(data);
    expect(mocks.tx.customer.findFirst.mock.calls[0][0].where).toEqual({ id: "selected", businessId: "business" });
    expect(mocks.tx.customer.findMany).not.toHaveBeenCalled();
  });
  it("serializes simultaneous acceptances and never creates duplicates on retry", async () => {
    let current = quote();
    mocks.tx.quote.findFirst.mockImplementation(async () => current);
    mocks.tx.quote.update.mockImplementation(async ({ data }) => { current = { ...current, status: data.status, customerId: data.customerId }; });
    await Promise.all([updateQuoteStatus(statusForm()), updateQuoteStatus(statusForm())]);
    expect(mocks.tx.customer.create).toHaveBeenCalledTimes(1);
    expect(mocks.tx.quote.update).toHaveBeenCalledTimes(1);
  });
  it("reuses one customer when two different quotes are accepted concurrently", async () => {
    const customers: { id: string; email: string; phone: string }[] = [];
    mocks.tx.customer.findMany.mockImplementation(async () => customers);
    mocks.tx.customer.create.mockImplementation(async ({ data }) => { const customer = { id: "shared", ...data }; customers.push(customer); return customer; });
    await Promise.all([updateQuoteStatus(statusForm()), updateQuoteStatus(form({ quoteId: "another", status: "ACCEPTED" }))]);
    expect(customers).toHaveLength(1);
    expect(mocks.tx.quote.update).toHaveBeenCalledTimes(2);
  });
  it("rejects premature acceptance, expired proposals and stale submissions", async () => {
    mocks.tx.quote.findFirst.mockResolvedValue(quote("DRAFT"));
    await expect(updateQuoteStatus(statusForm())).rejects.toThrow("no está permitido");
    mocks.tx.quote.findFirst.mockResolvedValue({ ...quote(), validUntil: new Date("2000-01-01") });
    await expect(updateQuoteStatus(statusForm())).rejects.toThrow("vigencia");
    mocks.tx.quote.findFirst.mockResolvedValue({ ...quote(), revision: 2 });
    await expect(updateQuoteStatus(statusForm())).rejects.toThrow("otra sesión");
    expect(mocks.tx.customer.create).not.toHaveBeenCalled();
  });
});

describe("draft editing and immutable issuance", () => {
  it.each(["issue", "send"])("assigns and snapshots five-day validity on first %s, not from a stale draft date", async (intent) => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-11-12T02:00:00Z"));
    const draft = { ...quote("DRAFT"), validUntil: new Date("2000-01-01T00:00:00Z") };
    mocks.detail.mockResolvedValue(draft);
    mocks.tx.quote.findFirst.mockResolvedValue(draft);
    if (intent === "issue") await issueQuotePdf(form({ quoteId: "quote", revision: "1" }));
    else await updateQuoteStatus(statusForm("SENT"));
    const validUntil = new Date("2026-11-16T00:00:00Z");
    expect(mocks.render).toHaveBeenCalledWith(expect.objectContaining({ validUntil }), new Date("2026-11-12T02:00:00Z"), false);
    expect(mocks.tx.quote.update.mock.calls[0][0].data).toMatchObject({ validUntil, issuedAt: new Date("2026-11-12T02:00:00Z") });
  });
  it("does not reissue an already issued PDF or extend its validity", async () => {
    mocks.detail.mockResolvedValue({ ...quote("DRAFT"), issuedAt: new Date("2026-11-01"), validUntil: new Date("2026-11-06") });
    await issueQuotePdf(form({ quoteId: "quote", revision: "1" }));
    expect(mocks.render).not.toHaveBeenCalled();
    expect(mocks.tx.quote.update).not.toHaveBeenCalled();
  });
  it("issues an immutable final PDF without marking sent or creating a customer", async () => {
    mocks.detail.mockResolvedValue(quote("DRAFT"));
    mocks.tx.quote.findFirst.mockResolvedValue(quote("DRAFT"));
    await issueQuotePdf(form({ quoteId: "quote", revision: "1" }));
    expect(mocks.tx.quote.update.mock.calls[0][0].data).toMatchObject({ issuedPdf: new Uint8Array(Buffer.from("%PDF-original")), issuedAt: expect.any(Date), revision: { increment: 1 } });
    expect(mocks.tx.quote.update.mock.calls[0][0].data.status).toBeUndefined();
    expect(mocks.tx.customer.create).not.toHaveBeenCalled();
  });
  it("marks sent using the existing final PDF instead of replacing it", async () => {
    const issued = { ...quote("DRAFT"), issuedAt: new Date() };
    mocks.detail.mockResolvedValue(issued);
    mocks.tx.quote.findFirst.mockResolvedValue(issued);
    await updateQuoteStatus(statusForm("SENT"));
    expect(mocks.render).not.toHaveBeenCalled();
    expect(mocks.tx.quote.update.mock.calls[0][0].data.status).toBe("SENT");
    expect(mocks.tx.quote.update.mock.calls[0][0].data.issuedPdf).toBeUndefined();
    expect(mocks.tx.quote.update.mock.calls[0][0].data.validUntil).toBeUndefined();
  });
  it("blocks commercial edits once the final PDF is generated, even before sending", async () => {
    mocks.tx.quote.findFirst.mockResolvedValue({ ...quote("DRAFT"), issuedAt: new Date() });
    await expect(saveQuote(editForm())).rejects.toThrow("PDF fue emitido");
    expect(mocks.tx.quoteItem.update).not.toHaveBeenCalled();
  });
  it("saves exact prices, public observations and commercial terms", async () => {
    mocks.tx.quote.findFirst.mockResolvedValue(quote("DRAFT"));
    expect(await saveQuote(editForm())).toBe(2);
    expect(mocks.tx.quoteItem.update).toHaveBeenCalledWith({ where: { id: "item" }, data: expect.objectContaining({ unitPrice: "12.50", quantity: 3, description: "Custom product" }) });
    expect(mocks.tx.quote.update.mock.calls[0][0].data).toMatchObject({ notes: "Public observation", paymentTerms: "50% deposit", revision: { increment: 1 } });
    expect(mocks.tx.quote.update.mock.calls[0][0].data.validUntil).toBeNull();
  });
  it("blocks editing after send and rejects stale or forged items", async () => {
    await expect(saveQuote(editForm())).rejects.toThrow("ya fue enviada");
    mocks.tx.quote.findFirst.mockResolvedValue({ ...quote("DRAFT"), revision: 2 });
    await expect(saveQuote(editForm())).rejects.toThrow("otra sesión");
    mocks.tx.quote.findFirst.mockResolvedValue(quote("DRAFT"));
    const data = editForm(); data.set("itemId", "foreign");
    await expect(saveQuote(data)).rejects.toThrow("productos");
    expect(mocks.tx.quoteItem.update).not.toHaveBeenCalled();
  });
  it("snapshots the PDF and state together only if its revision still matches", async () => {
    mocks.detail.mockResolvedValue(quote("DRAFT"));
    mocks.tx.quote.findFirst.mockResolvedValue(quote("DRAFT"));
    await updateQuoteStatus(statusForm("SENT"));
    expect(mocks.tx.quote.update.mock.calls[0][0].data).toMatchObject({ status: "SENT", issuedPdf: new Uint8Array(Buffer.from("%PDF-original")), issuedAt: expect.any(Date) });
    expect(mocks.render.mock.invocationCallOrder[0]).toBeLessThan(mocks.tx.$queryRaw.mock.invocationCallOrder[0]);
  });
  it("does not archive stale PDF bytes or mark a failed render as sent", async () => {
    mocks.detail.mockResolvedValue(quote("DRAFT"));
    mocks.tx.quote.findFirst.mockResolvedValue({ ...quote("DRAFT"), revision: 2 });
    await expect(updateQuoteStatus(form({ quoteId: "quote", status: "SENT" }))).rejects.toThrow("mientras se generaba");
    expect(mocks.tx.quote.update).not.toHaveBeenCalled();
    mocks.render.mockRejectedValue(new Error("Image failure"));
    await expect(updateQuoteStatus(statusForm("SENT"))).rejects.toThrow("Image failure");
    expect(mocks.tx.quote.update).not.toHaveBeenCalled();
  });
  it("allows private notes after acceptance but prevents concurrent overwrites", async () => {
    mocks.tx.quote.findFirst.mockResolvedValue({ ...quote("ACCEPTED"), internalNotes: "Original" });
    await saveQuoteInternalNotes(form({ quoteId: "quote", originalNotes: "Original", internalNotes: "Private follow-up" }));
    expect(mocks.tx.quote.update.mock.calls[0][0].data).toMatchObject({ internalNotes: "Private follow-up" });
    expect(mocks.tx.quote.update.mock.calls[0][0].data.issuedPdf).toBeUndefined();
    await expect(saveQuoteInternalNotes(form({ quoteId: "quote", originalNotes: "Old", internalNotes: "Overwrite" }))).rejects.toThrow("Otro usuario");
  });
  it("preserves the last successful revision on validation errors", async () => {
    mocks.tx.quote.findFirst.mockResolvedValue({ ...quote("DRAFT"), revision: 3 });
    expect(await submitQuoteAction({ revision: 2 }, editFormWithIntent())).toMatchObject({ status: "error", revision: 2 });
  });
  it("rejects cross-business customers while manually creating a quote", async () => {
    mocks.tx.customer.findFirst.mockResolvedValue(null);
    await expect(createQuote(form({ customerId: "foreign", productId: "product", quantity: "1" }))).rejects.toThrow("negocio");
    expect(mocks.tx.quote.create).not.toHaveBeenCalled();
  });
  it("preserves accepted prices when creating an order", async () => {
    mocks.tx.quote.findFirst.mockResolvedValue({ ...quote("ACCEPTED"), customerId: "customer", notes: "Public terms", internalNotes: "Secret" });
    await convertQuoteToOrder(form({ quoteId: "quote" }));
    expect(mocks.tx.order.create.mock.calls[0][0].data).toMatchObject({ customerId: "customer", notes: "Public terms", items: { create: [{ productId: "product", description: "Product", quantity: 2, unitPrice: new Prisma.Decimal("10.25") }] } });
  });
  it("does not mutate without authentication", async () => {
    mocks.auth.mockRejectedValue(new Error("Unauthorized"));
    await expect(updateQuoteStatus(statusForm())).rejects.toThrow("Unauthorized");
    expect(mocks.transaction).not.toHaveBeenCalled();
  });
});

function editFormWithIntent() { const data = editForm(); data.set("intent", "save"); return data; }

describe("commercial quotation versions", () => {
  const newDraft = () => ({ ...quote("DRAFT"), id: "new", versionNumber: 2, rootQuoteId: "quote", previousVersionId: "quote", adjustmentReason: "Negotiated finish", issuedAt: null });
  it.each(["SENT", "ACCEPTED"])("recotizes a %s proposal without inheriting acceptance or issued documents", async status => {
    mocks.tx.quote.findFirst.mockResolvedValue({ ...quote(status), customerId: "customer", issuedAt: new Date(), notes: "Public", internalNotes: "Private", requestId: "request", issuedPdf: Buffer.from("original") });
    await requote(form({ quoteId: "quote" }));
    const data = mocks.tx.quote.create.mock.calls[0][0].data;
    expect(data).toMatchObject({ rootQuoteId: "quote", previousVersionId: "quote", versionNumber: 2, status: "DRAFT", customerId: "customer", notes: "Public", items: { create: [expect.objectContaining({ quantity: 2, unitPrice: new Prisma.Decimal("10.25") })] } });
    for (const field of ["issuedPdf", "issuedAt", "validUntil", "internalNotes", "requestId", "supersededAt"]) expect(data[field]).toBeUndefined();
    expect(mocks.tx.quote.update.mock.calls[0][0].data.supersededAt).toBeUndefined();
  });
  it("allows replacing a definitive PDF even before marking it sent", async () => {
    mocks.tx.quote.findFirst.mockResolvedValue({ ...quote("DRAFT"), issuedAt: new Date() });
    await requote(form({ quoteId: "quote" }));
    expect(mocks.tx.quote.create).toHaveBeenCalledOnce();
  });
  it.each(["DRAFT", "REJECTED", "EXPIRED"])("rejects an unissued or closed %s source", async status => {
    mocks.tx.quote.findFirst.mockResolvedValue(quote(status));
    await expect(requote(form({ quoteId: "quote" }))).rejects.toThrow("Solo puedes recotizar");
    expect(mocks.tx.quote.create).not.toHaveBeenCalled();
  });
  it("returns the existing successor on retries rather than creating a fork", async () => {
    mocks.tx.quote.findFirst.mockResolvedValue({ ...quote(), nextVersion: { id: "existing" } });
    expect(await requote(form({ quoteId: "quote" }))).toBe("existing");
    expect(mocks.tx.quote.create).not.toHaveBeenCalled();
  });
  it("serializes simultaneous recotization requests into a single successor", async () => {
    let nextVersion: { id: string } | null = null;
    mocks.tx.quote.findFirst.mockImplementation(async () => ({ ...quote("ACCEPTED"), nextVersion }));
    mocks.tx.quote.create.mockImplementation(async () => { nextVersion = { id: "new" }; return nextVersion; });
    expect(await Promise.all([requote(form({ quoteId: "quote" })), requote(form({ quoteId: "quote" }))])).toEqual(["new", "new"]);
    expect(mocks.tx.quote.create).toHaveBeenCalledOnce();
  });
  it("keeps the same family and increments the commercial version, not the edit revision", async () => {
    mocks.tx.quote.findFirst.mockResolvedValue({ ...newDraft(), status: "SENT", revision: 14 });
    await requote(form({ quoteId: "new" }));
    expect(mocks.tx.quote.create.mock.calls[0][0].data).toMatchObject({ rootQuoteId: "quote", previousVersionId: "new", versionNumber: 3 });
  });
  it("requires a public adjustment reason before issuing a recotization", async () => {
    mocks.detail.mockResolvedValue({ ...newDraft(), adjustmentReason: " " });
    await expect(issueQuotePdf(form({ quoteId: "new", revision: "1" }))).rejects.toThrow("motivo del ajuste");
    expect(mocks.render).not.toHaveBeenCalled();
  });
  it("saves the public adjustment reason without replacing the issued predecessor", async () => {
    mocks.tx.quote.findFirst.mockResolvedValue(newDraft());
    const data = editForm(); data.set("adjustmentReason", "  New agreed finish  ");
    await saveQuote(data);
    expect(mocks.tx.quote.update).toHaveBeenCalledExactlyOnceWith({ where: { id: "new" }, data: expect.objectContaining({ adjustmentReason: "New agreed finish", notes: "Public observation" }) });
  });
  it("rejects unknown or cross-business sources and unauthenticated recotizations", async () => {
    mocks.tx.quote.findFirst.mockResolvedValue(null);
    await expect(requote(form({ quoteId: "foreign" }))).rejects.toThrow("no encontrada");
    expect(mocks.tx.quote.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: { id: "foreign", businessId: "business" } }));
    mocks.auth.mockRejectedValue(new Error("Unauthorized"));
    await expect(requote(form({ quoteId: "quote" }))).rejects.toThrow("Unauthorized");
    expect(mocks.tx.quote.create).not.toHaveBeenCalled();
  });
  it.each(["issue", "send"])("replaces the prior version atomically on %s without changing its archived PDF", async intent => {
    const draft = newDraft();
    mocks.detail.mockResolvedValue(draft);
    mocks.tx.quote.findFirst.mockImplementation(async ({ where }) => where.id === "new" ? draft : quote("ACCEPTED"));
    if (intent === "issue") await issueQuotePdf(form({ quoteId: "new", revision: "1" }));
    else await updateQuoteStatus(form({ quoteId: "new", status: "SENT", revision: "1" }));
    const old = mocks.tx.quote.update.mock.calls.find(([args]) => args.where.id === "quote")![0].data;
    const next = mocks.tx.quote.update.mock.calls.find(([args]) => args.where.id === "new")![0].data;
    expect(old.supersededAt).toBeInstanceOf(Date);
    expect(old.issuedPdf).toBeUndefined();
    expect(old.status).toBeUndefined();
    expect(next.issuedPdf).toBeInstanceOf(Uint8Array);
    expect(next.status).not.toBe("ACCEPTED");
  });
  it("blocks stale acceptances, sharing-state changes and orders on replaced versions", async () => {
    mocks.tx.quote.findFirst.mockResolvedValue({ ...quote(), supersededAt: new Date() });
    await expect(updateQuoteStatus(statusForm())).rejects.toThrow("reemplazada");
    await expect(convertQuoteToOrder(form({ quoteId: "quote" }))).rejects.toThrow("reemplazada");
    await expect(requote(form({ quoteId: "quote" }))).rejects.toThrow("reemplazada");
    expect(mocks.tx.order.create).not.toHaveBeenCalled();
    expect(mocks.tx.customer.create).not.toHaveBeenCalled();
  });
  it("blocks all commercial operations when any version already has an order", async () => {
    mocks.tx.order.findFirst.mockResolvedValue({ id: "existing-order" });
    mocks.tx.quote.findFirst.mockResolvedValue(newDraft());
    await expect(requote(form({ quoteId: "new" }))).rejects.toThrow("pedido");
    await expect(saveQuote(editForm())).rejects.toThrow("pedido");
    mocks.detail.mockResolvedValue(newDraft());
    await expect(issueQuotePdf(form({ quoteId: "new", revision: "1" }))).rejects.toThrow("pedido");
    await expect(convertQuoteToOrder(form({ quoteId: "new" }))).rejects.toThrow("pedido");
    expect(mocks.tx.quote.update).not.toHaveBeenCalled();
    expect(mocks.tx.order.create).not.toHaveBeenCalled();
    expect(mocks.tx.order.findFirst).toHaveBeenCalledWith({ where: { businessId: "business", quote: { OR: [{ id: "quote" }, { rootQuoteId: "quote" }] } }, select: { id: true } });
  });
  it("closes an unissued successor if the previously accepted version becomes an order", async () => {
    mocks.tx.quote.findFirst.mockResolvedValue({ ...quote("ACCEPTED"), nextVersion: { id: "new", issuedAt: null } });
    await convertQuoteToOrder(form({ quoteId: "quote" }));
    expect(mocks.tx.quote.update).toHaveBeenCalledWith({ where: { id: "new" }, data: expect.objectContaining({ status: "EXPIRED" }) });
  });
  it("prevents issuing a concurrently prepared PDF after the prior version becomes an order", async () => {
    const draft = newDraft();
    const original = { ...quote("ACCEPTED"), nextVersion: { id: "new", issuedAt: null } };
    let hasOrder = false;
    mocks.detail.mockResolvedValue(draft);
    mocks.tx.quote.findFirst.mockImplementation(async ({ where }) => where.id === "new" ? draft : original);
    mocks.tx.order.findFirst.mockImplementation(async () => hasOrder ? { id: "order" } : null);
    mocks.tx.order.create.mockImplementation(async () => { hasOrder = true; return { id: "order" }; });
    mocks.tx.quote.update.mockImplementation(async ({ where, data }) => { if (where.id === "new" && data.status) draft.status = data.status; });
    const results = await Promise.allSettled([convertQuoteToOrder(form({ quoteId: "quote" })), issueQuotePdf(form({ quoteId: "new", revision: "1" }))]);
    expect(results[0].status).toBe("fulfilled");
    expect(results[1].status).toBe("rejected");
    expect(draft.status).toBe("EXPIRED");
    expect(mocks.tx.quote.update.mock.calls.some(([args]) => args.data.issuedPdf)).toBe(false);
    expect(mocks.tx.order.create).toHaveBeenCalledOnce();
  });
  it("does not replace a version if PDF rendering fails or its predecessor is already superseded", async () => {
    mocks.detail.mockResolvedValue(newDraft());
    mocks.render.mockRejectedValueOnce(new Error("Image failure"));
    await expect(issueQuotePdf(form({ quoteId: "new", revision: "1" }))).rejects.toThrow("Image failure");
    expect(mocks.tx.quote.update).not.toHaveBeenCalled();
    mocks.tx.quote.findFirst.mockResolvedValueOnce(newDraft()).mockResolvedValueOnce({ ...quote(), supersededAt: new Date() });
    await expect(issueQuotePdf(form({ quoteId: "new", revision: "1" }))).rejects.toThrow("versión anterior cambió");
    expect(mocks.tx.quote.update).not.toHaveBeenCalled();
  });
});
