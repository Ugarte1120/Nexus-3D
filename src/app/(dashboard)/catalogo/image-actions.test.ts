import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ actor: vi.fn(), prepare: vi.fn(), finalize: vi.fn() }));
vi.mock("@/lib/auth/require-authenticated-user", () => ({ requireAdministrator: mocks.actor }));
vi.mock("@/lib/catalog/product-image-uploads", () => ({
  prepareImageUploads: mocks.prepare, finalizeImageUpload: mocks.finalize,
  ProductImageUploadError: class extends Error {},
}));
import { prepareProductImageUploads, finalizeProductImageUpload } from "./image-actions";

beforeEach(() => {
  vi.resetAllMocks();
  mocks.actor.mockResolvedValue({ id: "actor", businessId: "business" });
});

describe("image Server Action boundaries", () => {
  it("never prepares or finalizes uploads without active administrator membership", async () => {
    mocks.actor.mockRejectedValue(new Error("Unauthorized"));
    await expect(prepareProductImageUploads(null, [], "batch")).rejects.toThrow("Unauthorized");
    await expect(finalizeProductImageUpload("image")).rejects.toThrow("Unauthorized");
    expect(mocks.prepare).not.toHaveBeenCalled();
    expect(mocks.finalize).not.toHaveBeenCalled();
  });
  it("does not return SDK error details that may contain bearer tokens", async () => {
    mocks.prepare.mockRejectedValue(new Error("secret signed-token=DO-NOT-EXPOSE"));
    mocks.finalize.mockRejectedValue(new Error("secret signed-token=DO-NOT-EXPOSE"));
    const prepared = await prepareProductImageUploads(null, [], "batch");
    const finalized = await finalizeProductImageUpload("image");
    expect(prepared.status).toBe("error");
    expect(finalized.status).toBe("error");
    expect(JSON.stringify([prepared, finalized])).not.toContain("DO-NOT-EXPOSE");
  });
});
