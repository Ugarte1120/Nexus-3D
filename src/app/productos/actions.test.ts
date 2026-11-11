import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  rateLimit: vi.fn(), transaction: vi.fn(),
  product: { findFirst: vi.fn() },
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
  mocks.transaction.mockImplementation((_id, work) => work({ product: mocks.product, quoteRequest: mocks.quoteRequest }));
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("public quote submissions", () => {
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
    expect(mocks.product.findFirst).toHaveBeenCalledTimes(2);
    expect(mocks.quoteRequest.create).toHaveBeenCalledTimes(1);
  });
  it("acknowledges a duplicate without creating another request", async () => {
    mocks.quoteRequest.findFirst.mockResolvedValue({ id: "existing" });
    expect((await submitQuoteRequest({}, request())).status).toBe("success");
    expect(mocks.quoteRequest.create).not.toHaveBeenCalled();
  });
  it("does not create requests for a product removed during submission", async () => {
    mocks.product.findFirst.mockResolvedValueOnce({ id: "product", businessId: "business" }).mockResolvedValueOnce(null);
    expect((await submitQuoteRequest({}, request())).status).toBe("error");
    expect(mocks.quoteRequest.create).not.toHaveBeenCalled();
  });
  it("treats the honeypot as a no-op without touching persistence", async () => {
    const data = request(); data.set("website", "spam");
    expect((await submitQuoteRequest({}, data)).status).toBe("success");
    expect(mocks.rateLimit).not.toHaveBeenCalled();
  });
});
