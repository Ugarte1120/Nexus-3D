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
    order: { create: vi.fn() },
  },
}));
vi.mock("@/db/client", () => ({ getPrisma: () => ({ $transaction: mocks.transaction }) }));
vi.mock("@/db/primary-business", () => ({ requirePrimaryBusiness: async () => ({ id: "business" }) }));
vi.mock("@/lib/auth/require-authenticated-user", () => ({ requireAuthenticatedUser: mocks.auth }));
vi.mock("@/lib/quotes/pdf", () => ({ renderQuotePdf: mocks.render }));
vi.mock("@/lib/quotes/queries", () => ({ getQuoteDetail: mocks.detail }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));

import { convertQuoteRequest, convertQuoteToOrder, createQuote, issueQuotePdf, saveQuote, saveQuoteInternalNotes, submitQuoteAction, updateQuoteStatus } from "./actions";

const form = (values: Record<string, string>) => {
  const data = new FormData(); Object.entries(values).forEach(([key, value]) => data.set(key, value)); return data;
};
const quote = (status = "SENT") => ({
  id: "quote", businessId: "business", status, revision: 1, customerId: null, order: null,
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
  mocks.tx.customer.findMany.mockResolvedValue([]);
  mocks.tx.customer.create.mockResolvedValue({ id: "customer" });
  mocks.tx.product.findFirst.mockResolvedValue({ id: "product", name: "Product", suggestedPrice: new Prisma.Decimal(10), images: [] });
  mocks.tx.quote.create.mockResolvedValue({ id: "quote" });
  mocks.render.mockResolvedValue(Buffer.from("%PDF-original"));
});

describe("prospect-first quotation acceptance", () => {
  it("does not create or even search for a customer while preparing a request", async () => {
    mocks.tx.quoteRequest.findFirst.mockResolvedValue({ id: "request", status: "NEW", name: "Client", email: " CLIENT@Example.com ", phone: "+52 55 1234 5678", quantity: 2, message: "Original request", product: { id: "product", name: "Product", suggestedPrice: 10, images: [] } });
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
