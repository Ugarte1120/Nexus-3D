import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Prisma } from "@/generated/prisma/client";
import { MAX_PRODUCT_IMAGE_BYTES, PRODUCT_IMAGE_BUCKET, PRODUCT_IMAGE_STAGING_BUCKET } from "@/domain/catalog/image-upload";

const mocks = vi.hoisted(() => ({
  userProfile: { findFirst: vi.fn() },
  product: { findFirst: vi.fn() }, productImage: { findMany: vi.fn() },
  productImageUpload: { findMany: vi.fn(), findUnique: vi.fn(), count: vi.fn(), create: vi.fn(), update: vi.fn(), deleteMany: vi.fn() },
  sign: vi.fn(), download: vi.fn(), publish: vi.fn(), removeStaging: vi.fn(), removePublic: vi.fn(), transaction: vi.fn(),
}));
vi.mock("@/db/client", () => ({ getPrisma: () => mocks }));
vi.mock("@/db/business-transaction", () => ({ withBusinessTransaction: mocks.transaction }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => ({ storage: { from: (name: string) => name === "product-image-staging"
  ? { createSignedUploadUrl: mocks.sign, download: mocks.download, remove: mocks.removeStaging }
  : { upload: mocks.publish, remove: mocks.removePublic },
} }) }));
import { cleanupExpiredImageUploads, finalizeImageUpload, prepareImageUploads, readyImageUploads } from "./product-image-uploads";

const id = "00000000-0000-4000-8000-000000000001";
const batchId = "00000000-0000-4000-8000-000000000002";
const actor = { id: "actor", businessId: "business" };
const descriptor = { size: 4, type: "image/jpeg" };
function ticket() {
  return { id, batchId, position: 0, userId: actor.id, businessId: actor.businessId, productId: null,
    expectedBytes: 4, mimeType: "image/jpeg", stagingPath: "business/actor/image.upload", validatedAt: null,
    consumedAt: null, createdAt: new Date(), expiresAt: new Date(Date.now() + 60_000) };
}

beforeEach(() => {
  vi.resetAllMocks();
  mocks.transaction.mockImplementation((_businessId, work) => work(mocks));
  mocks.userProfile.findFirst.mockResolvedValue(actor);
  mocks.productImageUpload.findMany.mockResolvedValue([]);
  mocks.productImageUpload.count.mockResolvedValue(0);
  mocks.productImageUpload.findUnique.mockResolvedValue(ticket());
  mocks.productImageUpload.create.mockImplementation(async ({ data }) => ({ ...ticket(), ...data }));
  mocks.productImage.findMany.mockResolvedValue([]);
  mocks.product.findFirst.mockResolvedValue({ _count: { images: 0 } });
  mocks.sign.mockResolvedValue({ data: { token: "scoped-token" }, error: null });
  mocks.download.mockResolvedValue({ data: new Blob([new Uint8Array([255, 216, 255, 1])], { type: "image/jpeg" }), error: null });
  mocks.publish.mockResolvedValue({ error: null });
  mocks.removeStaging.mockResolvedValue({ error: null });
  mocks.removePublic.mockResolvedValue({ error: null });
});

describe("private upload reservations", () => {
  it("reserves owner-bound random paths and signs non-upserting private uploads", async () => {
    const result = await prepareImageUploads(actor, null, [descriptor], batchId);
    expect(result).toHaveLength(1);
    expect(result[0].path).toMatch(/^business\/actor\/[0-9a-f-]+\.upload$/);
    expect(mocks.productImageUpload.create.mock.calls[0][0].data).toMatchObject({ businessId: "business", userId: "actor", batchId, expectedBytes: 4, mimeType: "image/jpeg" });
    expect(mocks.sign).toHaveBeenCalledWith(result[0].path, { upsert: false });
    expect(mocks.publish).not.toHaveBeenCalled();
  });
  it("reuses reservations when signing/acknowledgment is retried", async () => {
    mocks.productImageUpload.findMany.mockResolvedValueOnce([]).mockResolvedValueOnce([ticket()]);
    expect((await prepareImageUploads(actor, null, [descriptor], batchId))[0].id).toBe(id);
    expect(mocks.productImageUpload.create).not.toHaveBeenCalled();
  });
  it("rejects changed metadata or a batch belonging to another owner", async () => {
    mocks.productImageUpload.findMany.mockResolvedValueOnce([]).mockResolvedValueOnce([{ ...ticket(), userId: "other" }]);
    await expect(prepareImageUploads(actor, null, [descriptor], batchId)).rejects.toThrow("no existe");
    expect(mocks.sign).not.toHaveBeenCalled();
  });
  it("bounds pending uploads and validates metadata before signing", async () => {
    mocks.productImageUpload.count.mockResolvedValue(10);
    await expect(prepareImageUploads(actor, null, [descriptor], batchId)).rejects.toThrow("demasiadas");
    await expect(prepareImageUploads(actor, null, [{ size: MAX_PRODUCT_IMAGE_BYTES + 1, type: "image/jpeg" }], batchId)).rejects.toThrow("máximo 5 MB");
    expect(mocks.sign).not.toHaveBeenCalled();
  });
  it("checks product ownership and existing slots before signing", async () => {
    mocks.product.findFirst.mockResolvedValue({ _count: { images: 5 } });
    await expect(prepareImageUploads(actor, id, [descriptor], batchId)).rejects.toThrow("supera cinco");
    expect(mocks.sign).not.toHaveBeenCalled();
  });
  it("rechecks membership before issuing upload tokens", async () => {
    mocks.userProfile.findFirst.mockResolvedValue(null);
    await expect(prepareImageUploads(actor, null, [descriptor], batchId)).rejects.toThrow("ya no tiene acceso");
    expect(mocks.sign).not.toHaveBeenCalled();
  });
});

describe("authoritative per-image finalization", () => {
  it("publishes the validated bytes, not a move or a client-supplied URL", async () => {
    await finalizeImageUpload(actor, id);
    expect(mocks.download).toHaveBeenCalledWith(ticket().stagingPath);
    const [path, bytes, options] = mocks.publish.mock.calls[0];
    expect(path).toBe(`business/${id}/image.jpg`);
    expect([...bytes]).toEqual([255, 216, 255, 1]);
    expect(options).toMatchObject({ contentType: "image/jpeg", upsert: true });
    expect(mocks.productImageUpload.update).toHaveBeenCalledWith({ where: { id }, data: { validatedAt: expect.any(Date) } });
  });
  it("accepts a full 5 MiB file fetched from Storage without an inbound file request", async () => {
    const bytes = new Uint8Array(MAX_PRODUCT_IMAGE_BYTES); bytes.set([255, 216, 255]);
    mocks.productImageUpload.findUnique.mockResolvedValue({ ...ticket(), expectedBytes: MAX_PRODUCT_IMAGE_BYTES });
    mocks.download.mockResolvedValue({ data: new Blob([bytes]), error: null });
    await finalizeImageUpload(actor, id);
    expect(mocks.publish.mock.calls[0][1].byteLength).toBe(MAX_PRODUCT_IMAGE_BYTES);
  });
  it.each(["foreign-user", "foreign-business", "expired"])("rejects %s uploads before contacting Storage", async kind => {
    const row = kind === "foreign-user" ? { ...ticket(), userId: "other" }
      : kind === "foreign-business" ? { ...ticket(), businessId: "other" }
      : { ...ticket(), expiresAt: new Date(0) };
    mocks.productImageUpload.findUnique.mockResolvedValue(row);
    await expect(finalizeImageUpload(actor, id)).rejects.toThrow("no existe");
    expect(mocks.download).not.toHaveBeenCalled();
  });
  it("rejects missing bytes, oversized content, wrong sizes and forged signatures", async () => {
    for (const data of [null, new Blob([new Uint8Array(MAX_PRODUCT_IMAGE_BYTES + 1)]), new Blob(["short"]), new Blob(["fake"])]) {
      mocks.download.mockResolvedValue({ data, error: null });
      await expect(finalizeImageUpload(actor, id)).rejects.toThrow();
    }
    expect(mocks.publish).not.toHaveBeenCalled();
    expect(mocks.productImageUpload.update).not.toHaveBeenCalled();
  });
  it("retries publication failures without marking an upload ready", async () => {
    mocks.publish.mockResolvedValueOnce({ error: { message: "offline" } });
    await expect(finalizeImageUpload(actor, id)).rejects.toThrow("Intenta nuevamente");
    expect(mocks.productImageUpload.update).not.toHaveBeenCalled();
    await finalizeImageUpload(actor, id);
    expect(mocks.productImageUpload.update).toHaveBeenCalledTimes(1);
  });
  it("makes a finalized retry a no-op", async () => {
    mocks.productImageUpload.findUnique.mockResolvedValue({ ...ticket(), validatedAt: new Date() });
    await finalizeImageUpload(actor, id);
    expect(mocks.download).not.toHaveBeenCalled();
    expect(mocks.publish).not.toHaveBeenCalled();
  });
  it("rechecks membership after Storage IO before marking ready", async () => {
    mocks.userProfile.findFirst.mockResolvedValueOnce(actor).mockResolvedValueOnce(null);
    await expect(finalizeImageUpload(actor, id)).rejects.toThrow("ya no tiene acceso");
    expect(mocks.productImageUpload.update).not.toHaveBeenCalled();
  });
  it("does not attach an unvalidated object even if the client knows its UUID", async () => {
    mocks.productImageUpload.findMany.mockResolvedValue([ticket()]);
    await expect(readyImageUploads(mocks as unknown as Prisma.TransactionClient, actor, [id])).rejects.toThrow("termine la validación");
  });
});

describe("expired upload cleanup", () => {
  it("removes staged/orphaned files but preserves public files still in use", async () => {
    const other = { ...ticket(), id: "00000000-0000-4000-8000-000000000003", stagingPath: "other.upload" };
    mocks.productImageUpload.findMany.mockResolvedValue([ticket(), other]);
    mocks.productImage.findMany.mockResolvedValue([{ storagePath: `business/${id}/image.jpg` }]);
    await cleanupExpiredImageUploads(actor);
    expect(mocks.removeStaging).toHaveBeenCalledWith([ticket().stagingPath, "other.upload"]);
    expect(mocks.removePublic).toHaveBeenCalledWith([`business/${other.id}/image.jpg`]);
    expect(mocks.productImageUpload.deleteMany).toHaveBeenCalled();
    expect(PRODUCT_IMAGE_STAGING_BUCKET).not.toBe(PRODUCT_IMAGE_BUCKET);
  });
  it("retains cleanup records after failed Storage deletion", async () => {
    mocks.productImageUpload.findMany.mockResolvedValue([ticket()]);
    mocks.removeStaging.mockResolvedValue({ error: { message: "offline" } });
    await cleanupExpiredImageUploads(actor);
    expect(mocks.productImageUpload.deleteMany).not.toHaveBeenCalled();
  });
});
