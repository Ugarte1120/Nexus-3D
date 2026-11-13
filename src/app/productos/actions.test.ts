import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  rateLimit: vi.fn(), transaction: vi.fn(),
  product: { findFirst: vi.fn(), findMany: vi.fn() },
  quoteRequest: { findFirst: vi.fn(), create: vi.fn() },
}));
vi.mock("@/db/client", () => ({ getPrisma: () => ({ product: mocks.product }) }));
vi.mock("@/db/business-transaction", () => ({ withBusinessTransaction: mocks.transaction }));
vi.mock("@/lib/security/quote-rate-limit", () => ({ allowQuoteSubmission: mocks.rateLimit }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
import { submitQuoteRequest } from "./actions";

function request() {
  const data = new FormData();
  Object.entries({ productId: "product", name: "Customer", email: "person@example.com", phone: "5512345678", quantity: "1" }).forEach(([key, value]) => data.set(key, value));
  return data;
}

beforeEach(() => {
  vi.resetAllMocks();
  mocks.rateLimit.mockResolvedValue(true);
  mocks.product.findFirst.mockResolvedValue({ id: "product", businessId: "business", slug: "product" });
  mocks.product.findMany.mockResolvedValue([{ id: "product" }]);
  mocks.quoteRequest.create.mockResolvedValue({ id: "saved-request" });
  mocks.transaction.mockImplementation((_id, work) => work({ product: mocks.product, quoteRequest: mocks.quoteRequest }));
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("public quote submissions", () => {
  it("returns the actual persisted reference only after a successful insert", async () => {
    expect(await submitQuoteRequest({}, request())).toMatchObject({ status: "success", requestId: "saved-request" });
  });
  it("does not issue a reference when persistence fails", async () => {
    mocks.quoteRequest.create.mockRejectedValue(new Error("offline"));
    expect(await submitQuoteRequest({}, request())).toMatchObject({ status: "error" });
    expect((await submitQuoteRequest({}, request())).requestId).toBeUndefined();
  });
  it.each([null, "", "   "])("requires a phone even with a valid email (phone: %s)", async phone => {
    const data = request();
    if (phone === null) data.delete("phone"); else data.set("phone", phone);
    expect(await submitQuoteRequest({}, data)).toEqual({ status: "error", message: "Ingresa tu número telefónico para poder contactarte." });
    expect(mocks.rateLimit).not.toHaveBeenCalled();
    expect(mocks.product.findFirst).not.toHaveBeenCalled();
    expect(mocks.quoteRequest.create).not.toHaveBeenCalled();
  });
  it("allows a valid phone without an email", async () => {
    const data = request(); data.delete("email");
    expect((await submitQuoteRequest({}, data)).status).toBe("success");
    expect(mocks.quoteRequest.create).toHaveBeenCalledWith({ data: expect.objectContaining({ phone: "5512345678", email: null }) });
  });
  it("still rejects an invalid phone before persistence", async () => {
    const data = request(); data.set("phone", "123");
    expect(await submitQuoteRequest({}, data)).toEqual({ status: "error", message: "Ingresa un teléfono válido." });
    expect(mocks.quoteRequest.create).not.toHaveBeenCalled();
  });
  it("rejects rate-limited submissions before querying the product or inserting", async () => {
    mocks.rateLimit.mockResolvedValue(false);
    expect((await submitQuoteRequest({}, request())).status).toBe("error");
    expect(mocks.product.findFirst).not.toHaveBeenCalled();
    expect(mocks.quoteRequest.create).not.toHaveBeenCalled();
  });
  it("does not insert when the limiter fails", async () => {
    mocks.rateLimit.mockRejectedValue(new Error("offline"));
    expect((await submitQuoteRequest({}, request())).status).toBe("error");
    expect(mocks.transaction).not.toHaveBeenCalled();
  });
  it("checks publication and duplicates again under the business lock", async () => {
    expect((await submitQuoteRequest({}, request())).status).toBe("success");
    expect(mocks.transaction).toHaveBeenCalledWith("business", expect.any(Function));
    expect(mocks.product.findFirst).toHaveBeenCalledTimes(1);
    expect(mocks.product.findMany).toHaveBeenCalledExactlyOnceWith({ where: { id: { in: ["product"] }, businessId: "business", isPublished: true, isActive: true }, select: { id: true } });
    expect(mocks.quoteRequest.create).toHaveBeenCalledTimes(1);
  });
  it("acknowledges a duplicate without creating another request", async () => {
    mocks.quoteRequest.findFirst.mockResolvedValue({ id: "existing" });
    expect(await submitQuoteRequest({}, request())).toMatchObject({ status: "success", requestId: "existing" });
    expect(mocks.quoteRequest.create).not.toHaveBeenCalled();
  });
  it("does not create requests for a product removed during submission", async () => {
    mocks.product.findMany.mockResolvedValue([]);
    expect((await submitQuoteRequest({}, request())).status).toBe("error");
    expect(mocks.quoteRequest.create).not.toHaveBeenCalled();
  });
  it("treats the honeypot as a no-op without touching persistence", async () => {
    const data = request(); data.set("website", "spam");
    expect((await submitQuoteRequest({}, data)).status).toBe("success");
    expect(mocks.rateLimit).not.toHaveBeenCalled();
  });
  it("creates one request with all validated lines and ignores client price/business fields", async () => {
    const data = request();
    data.set("items", JSON.stringify([{ productId: "product", quantity: 2, message: " Blue ", unitPrice: 1 }, { productId: "second", quantity: 5, message: "Name" }]));
    mocks.product.findMany.mockResolvedValue([{ id: "product" }, { id: "second" }]);
    expect((await submitQuoteRequest({}, data)).status).toBe("success");
    expect(mocks.product.findMany).toHaveBeenCalledWith({ where: { id: { in: ["product", "second"] }, businessId: "business", isPublished: true, isActive: true }, select: { id: true } });
    expect(mocks.quoteRequest.create).toHaveBeenCalledExactlyOnceWith({ data: expect.objectContaining({ businessId: "business", items: { create: [
      { productId: "product", quantity: 2, message: "Blue", position: 0 },
      { productId: "second", quantity: 5, message: "Name", position: 1 },
    ] } }) });
  });
  it.each(["[]", "{}", "not json", JSON.stringify([{ productId: "product", quantity: 0 }]), JSON.stringify([{ productId: "product", quantity: 1 }, { productId: "product", quantity: 2 }])])("rejects invalid lists before querying or inserting (%s)", async items => {
    const data = request(); data.set("items", items);
    expect((await submitQuoteRequest({}, data)).status).toBe("error");
    expect(mocks.product.findFirst).not.toHaveBeenCalled();
    expect(mocks.quoteRequest.create).not.toHaveBeenCalled();
  });
  it("rejects the whole list when a product belongs to another business or is unavailable", async () => {
    const data = request(); data.set("items", JSON.stringify([{ productId: "product", quantity: 1 }, { productId: "other-business", quantity: 2 }]));
    mocks.product.findMany.mockResolvedValue([{ id: "product" }]);
    expect((await submitQuoteRequest({}, data)).status).toBe("error");
    expect(mocks.quoteRequest.create).not.toHaveBeenCalled();
  });
  it("deduplicates the entire selection, not just the first product", async () => {
    const data = request(); data.set("items", JSON.stringify([{ productId: "product", quantity: 2 }, { productId: "second", quantity: 3, message: "Red" }]));
    mocks.product.findMany.mockResolvedValue([{ id: "product" }, { id: "second" }]);
    await submitQuoteRequest({}, data);
    const where = mocks.quoteRequest.findFirst.mock.calls[0][0].where;
    expect(where.items).toEqual({ every: { productId: { in: ["product", "second"] } } });
    expect(where.AND).toEqual([{ items: { some: { productId: "product", quantity: 2, message: null } } }, { items: { some: { productId: "second", quantity: 3, message: "Red" } } }]);
  });
});
