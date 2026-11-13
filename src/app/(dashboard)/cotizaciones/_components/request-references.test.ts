import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ auth: vi.fn(), findFirst: vi.fn(), sign: vi.fn() }));
vi.mock("@/lib/auth/require-authenticated-user", () => ({ requireAuthenticatedUser: mocks.auth }));
vi.mock("@/db/primary-business", () => ({ requirePrimaryBusiness: async () => ({ id: "business" }) }));
vi.mock("@/db/client", () => ({ getPrisma: () => ({ quoteRequest: { findFirst: mocks.findFirst } }) }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => ({ storage: { from: () => ({ createSignedUrl: mocks.sign }) } }) }));
import { RequestReferences } from "./request-references";

beforeEach(() => {
  vi.resetAllMocks();
  mocks.findFirst.mockResolvedValue({ references: [{ storagePath: "business/request/reference.webp", position: 0 }] });
  mocks.sign.mockResolvedValue({ data: { signedUrl: "https://example.com/private-reference?token=short-lived" }, error: null });
});

describe("private idea references", () => {
  it("requires authentication and scopes the lookup to the current business before signing", async () => {
    const html = renderToStaticMarkup(await RequestReferences({ requestId: "request" }));
    expect(mocks.auth).toHaveBeenCalled();
    expect(mocks.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: { id: "request", businessId: "business" } }));
    expect(mocks.sign).toHaveBeenCalledWith("business/request/reference.webp", 900);
    expect(html).toContain("Abrir referencia 1");
    expect(html).not.toContain("business/request/reference.webp");
  });
  it("does not query or sign when authentication fails", async () => {
    mocks.auth.mockRejectedValue(new Error("unauthorized"));
    await expect(RequestReferences({ requestId: "request" })).rejects.toThrow("unauthorized");
    expect(mocks.findFirst).not.toHaveBeenCalled();
    expect(mocks.sign).not.toHaveBeenCalled();
  });
  it("does not sign references for requests outside the business", async () => {
    mocks.findFirst.mockResolvedValue(null);
    expect(await RequestReferences({ requestId: "other" })).toBeNull();
    expect(mocks.sign).not.toHaveBeenCalled();
  });
  it("keeps the request readable when storage is unavailable", async () => {
    mocks.sign.mockResolvedValue({ data: null, error: new Error("offline") });
    const html = renderToStaticMarkup(await RequestReferences({ requestId: "request" }));
    expect(html).toContain("No pudimos cargar las referencias");
  });
});
