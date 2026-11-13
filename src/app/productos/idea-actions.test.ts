import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  business: vi.fn(), rateLimit: vi.fn(), transaction: vi.fn(), normalize: vi.fn(),
  findUnique: vi.fn(), create: vi.fn(), upload: vi.fn(), remove: vi.fn(),
}));
vi.mock("@/db/primary-business", () => ({ getPrimaryBusiness: mocks.business }));
vi.mock("@/db/business-transaction", () => ({ withBusinessTransaction: mocks.transaction }));
vi.mock("@/lib/security/quote-rate-limit", () => ({ allowQuoteSubmission: mocks.rateLimit }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => ({ storage: { from: () => ({ upload: mocks.upload, remove: mocks.remove }) } }) }));
vi.mock("@/lib/quotes/idea-references", () => ({ IDEA_REFERENCE_BUCKET: "quote-references", normalizeIdeaReference: mocks.normalize }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
import { submitCustomIdea } from "./idea-actions";

function form(withImage = false) {
  const data = new FormData();
  Object.entries({ submissionId: "00000000-0000-4000-8000-000000000001", name: "Customer", phone: "5512345678", quantity: "3", message: "Custom lamp", businessId: "untrusted", unitPrice: "1" }).forEach(([key, value]) => data.set(key, value));
  if (withImage) data.append("references", new File(["image"], "reference.png", { type: "image/png" }));
  return data;
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  mocks.business.mockResolvedValue({ id: "business" });
  mocks.rateLimit.mockResolvedValue(true);
  mocks.normalize.mockResolvedValue(Buffer.from("normalized webp"));
  mocks.upload.mockResolvedValue({ error: null });
  mocks.remove.mockResolvedValue({ error: null });
  mocks.transaction.mockImplementation((_id, work) => work({ quoteRequest: { findUnique: mocks.findUnique, create: mocks.create } }));
});

describe("public custom idea submissions", () => {
  it("creates a pending product-free request and ignores client pricing/tenant fields", async () => {
    expect(await submitCustomIdea({}, form())).toMatchObject({ status: "success", requestId: "00000000-0000-4000-8000-000000000001" });
    const data = mocks.create.mock.calls[0][0].data;
    expect(data).toMatchObject({ businessId: "business", name: "Customer", phone: "5512345678", email: null, message: "Custom lamp", ideaQuantity: 3, references: { create: [] } });
    expect(data.items).toBeUndefined();
    expect(data.unitPrice).toBeUndefined();
    expect(mocks.transaction).toHaveBeenCalledWith("business", expect.any(Function));
  });
  it("uploads only normalized bytes privately and links paths to the request", async () => {
    expect((await submitCustomIdea({}, form(true))).status).toBe("success");
    expect(mocks.upload).toHaveBeenCalledWith(expect.stringMatching(/^business\/.*\.webp$/), Buffer.from("normalized webp"), { contentType: "image/webp", upsert: false });
    expect(mocks.create.mock.calls[0][0].data.references.create).toEqual([{ storagePath: mocks.upload.mock.calls[0][0], position: 0 }]);
    expect(mocks.remove).not.toHaveBeenCalled();
  });
  it("acknowledges a retry without duplicating uploads or the request", async () => {
    mocks.findUnique.mockResolvedValue({ businessId: "business", phone: "5512345678", name: "Customer", email: null, message: "Custom lamp", ideaQuantity: 3 });
    expect((await submitCustomIdea({}, form(true))).status).toBe("success");
    expect(mocks.create).not.toHaveBeenCalled();
    expect(mocks.upload).not.toHaveBeenCalled();
  });
  it("does not acknowledge a colliding submission from another business", async () => {
    mocks.findUnique.mockResolvedValue({ businessId: "other" });
    expect((await submitCustomIdea({}, form())).status).toBe("error");
    expect(mocks.create).not.toHaveBeenCalled();
  });
  it("validates contact details before rate limiting or writing", async () => {
    const data = form(); data.set("phone", "");
    expect((await submitCustomIdea({}, data)).status).toBe("error");
    expect(mocks.rateLimit).not.toHaveBeenCalled();
    expect(mocks.transaction).not.toHaveBeenCalled();
  });
  it("honors rate limits before decoding images or uploading", async () => {
    mocks.rateLimit.mockResolvedValue(false);
    expect((await submitCustomIdea({}, form(true))).status).toBe("error");
    expect(mocks.normalize).not.toHaveBeenCalled();
    expect(mocks.upload).not.toHaveBeenCalled();
  });
  it("does not write when image decoding fails", async () => {
    mocks.normalize.mockRejectedValue(new Error("bad image"));
    expect((await submitCustomIdea({}, form(true))).status).toBe("error");
    expect(mocks.upload).not.toHaveBeenCalled();
    expect(mocks.create).not.toHaveBeenCalled();
  });
  it("cleans uploaded references when persistence fails", async () => {
    mocks.create.mockRejectedValue(new Error("database unavailable"));
    expect((await submitCustomIdea({}, form(true))).status).toBe("error");
    expect(mocks.remove).toHaveBeenCalledWith([mocks.upload.mock.calls[0][0]]);
  });
  it("cleans attempted uploads after a storage failure and never inserts", async () => {
    mocks.upload.mockResolvedValue({ error: new Error("storage unavailable") });
    expect((await submitCustomIdea({}, form(true))).status).toBe("error");
    expect(mocks.create).not.toHaveBeenCalled();
    expect(mocks.remove).toHaveBeenCalled();
  });
  it("ignores honeypot submissions without side effects", async () => {
    const data = form(true); data.set("website", "spam");
    expect((await submitCustomIdea({}, data)).status).toBe("success");
    expect(mocks.rateLimit).not.toHaveBeenCalled();
    expect(mocks.transaction).not.toHaveBeenCalled();
  });
});
