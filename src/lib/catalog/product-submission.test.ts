import { beforeEach, describe, expect, it, vi } from "vitest";
import { submitProductWithImages, type ProductImageBatch } from "./product-submission";
import { MAX_PRODUCT_IMAGE_BYTES } from "@/domain/catalog/image-upload";
import { appendProductImages } from "@/domain/catalog/image-selection";

const prepare = vi.fn(), upload = vi.fn(), finalize = vi.fn(), save = vi.fn();
const dependencies = { prepare, upload, finalize, save };
function batch(count = 5): ProductImageBatch {
  return { files: Array.from({ length: count }, (_, index) => new File([new Uint8Array(MAX_PRODUCT_IMAGE_BYTES)], `${index}.jpg`, { type: "image/jpeg" })) };
}
beforeEach(() => {
  vi.resetAllMocks();
  prepare.mockImplementation(async (_product, files) => ({ status: "success", uploads: files.map((_: unknown, index: number) => ({
    id: `image-${index}`, path: `private/${index}`, token: "scoped-token", expiresAt: new Date(Date.now() + 60_000).toISOString(),
  })) }));
  upload.mockResolvedValue({ error: null });
  finalize.mockResolvedValue({ status: "success" });
  save.mockResolvedValue({ status: "success", productId: "product", imageCount: 5 });
});

describe("integrated direct-upload product submission", () => {
  it("publishes all accumulated captures before navigating back to the catalog", async () => {
    const [first, second] = batch(2).files;
    const selected = appendProductImages(appendProductImages([], [first], 0).files, [second], 0);
    const onPublished = vi.fn();
    const form = new FormData(); form.set("intent", "publish");
    await submitProductWithImages({}, form, { files: selected.files }, { ...dependencies, onPublished });
    expect(upload.mock.calls.map(call => call[1])).toEqual([first, second]);
    expect(save.mock.calls[0][1].getAll("imageUploadId")).toHaveLength(2);
    expect(onPublished).toHaveBeenCalledOnce();
    expect(onPublished.mock.invocationCallOrder[0]).toBeGreaterThan(save.mock.invocationCallOrder[0]);
    expect(save.mock.invocationCallOrder[0]).toBeGreaterThan(finalize.mock.invocationCallOrder[1]);
  });

  it("does not navigate after saving a draft", async () => {
    const form = new FormData(); form.set("intent", "draft");
    const onPublished = vi.fn();
    await submitProductWithImages({}, form, batch(1), { ...dependencies, onPublished });
    expect(onPublished).not.toHaveBeenCalled();
  });

  it("does not navigate on publish failure and preserves the batch for a successful retry", async () => {
    const selected = batch(1), onPublished = vi.fn();
    const form = new FormData(); form.set("intent", "publish");
    save.mockResolvedValueOnce({ status: "error", message: "Fix price" });
    expect((await submitProductWithImages({}, form, selected, { ...dependencies, onPublished })).status).toBe("error");
    expect(onPublished).not.toHaveBeenCalled();
    expect(selected.files).toHaveLength(1);
    await submitProductWithImages({}, form, selected, { ...dependencies, onPublished });
    expect(onPublished).toHaveBeenCalledOnce();
    expect(upload).toHaveBeenCalledTimes(1);
  });

  it("does not navigate or save when a photo upload fails", async () => {
    const form = new FormData(); form.set("intent", "publish");
    const onPublished = vi.fn();
    upload.mockResolvedValueOnce({ error: "network" });
    finalize.mockResolvedValueOnce({ status: "error", message: "Not received" });
    await submitProductWithImages({}, form, batch(1), { ...dependencies, onPublished });
    expect(onPublished).not.toHaveBeenCalled();
    expect(save).not.toHaveBeenCalled();
  });
  it("uploads five full-size files directly while Server Actions receive only metadata and IDs", async () => {
    const selected = batch();
    const form = new FormData(); form.append("images", selected.files[0]); form.set("name", "Part");
    const result = await submitProductWithImages({}, form, selected, dependencies);
    expect(result.status).toBe("success");
    expect(prepare.mock.calls[0][1]).toEqual(Array.from({ length: 5 }, () => ({ size: MAX_PRODUCT_IMAGE_BYTES, type: "image/jpeg" })));
    expect(upload).toHaveBeenCalledTimes(5);
    expect(upload.mock.calls[0][1]).toBe(selected.files[0]);
    expect(finalize).toHaveBeenCalledTimes(5);
    expect(save.mock.calls[0][1].getAll("imageUploadId")).toHaveLength(5);
    expect([...save.mock.calls[0][1].values()].every(value => typeof value === "string")).toBe(true);
    expect(new TextEncoder().encode(JSON.stringify([...form.entries()])).length).toBeLessThan(4096);
  });
  it("does not save when preparation or validation fails", async () => {
    prepare.mockResolvedValueOnce({ status: "error", message: "Not allowed" });
    expect((await submitProductWithImages({}, new FormData(), batch(1), dependencies)).status).toBe("error");
    expect(upload).not.toHaveBeenCalled();
    finalize.mockResolvedValueOnce({ status: "error", message: "Invalid bytes" });
    expect((await submitProductWithImages({}, new FormData(), batch(1), dependencies)).status).toBe("error");
    expect(save).not.toHaveBeenCalled();
  });
  it("retries failed validation without reuploading already received files", async () => {
    const selected = batch(1);
    finalize.mockResolvedValueOnce({ status: "error", message: "Temporary failure" });
    await submitProductWithImages({}, new FormData(), selected, dependencies);
    expect((await submitProductWithImages({}, new FormData(), selected, dependencies)).status).toBe("success");
    expect(upload).toHaveBeenCalledTimes(1);
    expect(prepare).toHaveBeenCalledTimes(1);
  });
  it("resumes a partially uploaded batch without duplicating earlier images", async () => {
    const selected = batch(2);
    upload.mockResolvedValueOnce({ error: null }).mockResolvedValueOnce({ error: "network" });
    finalize.mockResolvedValueOnce({ status: "success" }).mockResolvedValueOnce({ status: "error", message: "Not received" });
    await submitProductWithImages({}, new FormData(), selected, dependencies);
    await submitProductWithImages({}, new FormData(), selected, dependencies);
    expect(prepare).toHaveBeenCalledTimes(1);
    expect(upload).toHaveBeenCalledTimes(3);
    expect(save).toHaveBeenCalledTimes(1);
  });
  it("recovers an acknowledged-as-failed upload by validating the actual object", async () => {
    upload.mockResolvedValue({ error: "duplicate after lost response" });
    expect((await submitProductWithImages({}, new FormData(), batch(1), dependencies)).status).toBe("success");
    expect(finalize).toHaveBeenCalledTimes(1);
  });
  it("keeps references for retry after a product form validation error", async () => {
    const selected = batch(1);
    save.mockResolvedValueOnce({ status: "error", message: "Fix price" });
    await submitProductWithImages({}, new FormData(), selected, dependencies);
    await submitProductWithImages({}, new FormData(), selected, dependencies);
    expect(upload).toHaveBeenCalledTimes(1);
    expect(finalize).toHaveBeenCalledTimes(1);
    expect(save).toHaveBeenCalledTimes(2);
  });
  it("preserves the created product identity across subsequent saves", async () => {
    const form = new FormData();
    await submitProductWithImages({ productId: "existing", imageCount: 3 }, form, { files: [] }, dependencies);
    expect(form.get("productId")).toBe("existing");
    expect(prepare).not.toHaveBeenCalled();
  });
  it("replaces expired reservations rather than reusing expired signed tokens", async () => {
    const selected = batch(1);
    await submitProductWithImages({}, new FormData(), selected, dependencies);
    const oldBatchId = selected.id;
    selected.uploads![0].expiresAt = new Date(0).toISOString();
    await submitProductWithImages({}, new FormData(), selected, dependencies);
    expect(selected.id).not.toBe(oldBatchId);
    expect(prepare).toHaveBeenCalledTimes(2);
  });
});
