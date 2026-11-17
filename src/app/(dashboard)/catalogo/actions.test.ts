import { beforeEach, describe, expect, it, vi } from "vitest";
import { Prisma } from "@/generated/prisma/client";

const mocks = vi.hoisted(() => ({
  material: { findMany: vi.fn() }, printer: { findFirst: vi.fn() },
  productCategory: { findFirst: vi.fn() },
  product: { findFirst: vi.fn(), create: vi.fn(), update: vi.fn() },
  productImage: { create: vi.fn(), findMany: vi.fn() },
  productImageUpload: { findMany: vi.fn(), update: vi.fn() },
  userProfile: { findFirst: vi.fn() }, publicUrl: vi.fn(),
}));
vi.mock("@/db/client", () => ({ getPrisma: () => mocks }));
vi.mock("@/db/business-transaction", () => ({ withBusinessTransaction: (_id: string, work: (tx: typeof mocks) => unknown) => work(mocks) }));
vi.mock("@/db/primary-business", () => ({ requirePrimaryBusiness: async () => ({ id: "business", electricityRate: "0", laborHourlyCost: "0" }) }));
vi.mock("@/lib/auth/require-authenticated-user", () => ({ requireAdministrator: async () => ({ id: "actor", businessId: "business" }), requireAuthenticatedUser: async () => {} }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => ({ storage: { from: () => ({ getPublicUrl: mocks.publicUrl }) } }) }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
import { saveProduct } from "./actions";

const imageId = "00000000-0000-4000-8000-000000000001";
const product = { id: "product", slug: "part", name: "Part" };
function data(ids: string[] = []) {
  const form = new FormData();
  Object.entries({ name: "Part", category: "Parts", materialId: "material", materialQuantity: "1", printerId: "printer", machineMinutes: "1", laborMinutes: "0", additionalCost: "0", failureRatePercent: "0", commissionPercent: "0", marginPercent: "30" }).forEach(([key, value]) => form.set(key, value));
  ids.forEach(id => form.append("imageUploadId", id));
  return form;
}
const ticket = (id = imageId) => ({ id, businessId: "business", userId: "actor", productId: null, validatedAt: new Date(), consumedAt: null, expiresAt: new Date(Date.now() + 60_000), mimeType: "image/jpeg" });

beforeEach(() => {
  vi.resetAllMocks();
  mocks.material.findMany.mockResolvedValue([{ id: "material", unit: "GRAM", unitCost: new Prisma.Decimal(1) }]);
  mocks.printer.findFirst.mockResolvedValue({ id: "printer", machineHourlyCost: 1, powerWatts: 0 });
  mocks.productCategory.findFirst.mockResolvedValue({ name: "Parts", isActive: true });
  mocks.product.findFirst.mockImplementation(async ({ where }) => where.id ? product : null);
  mocks.product.create.mockResolvedValue(product);
  mocks.product.update.mockResolvedValue(product);
  mocks.productImage.findMany.mockResolvedValue([]);
  mocks.productImageUpload.findMany.mockResolvedValue([]);
  mocks.userProfile.findFirst.mockResolvedValue({ id: "actor" });
  mocks.publicUrl.mockReturnValue({ data: { publicUrl: "https://example.com/photo.jpg" } });
});

describe("reference-only atomic product saves", () => {
  it("stores manual and suggested prices separately with the chosen time unit", async () => {
    const form = data(); form.set("manualPrice", "149.50"); form.set("machineTimeUnit", "hours"); form.set("machineMinutes", "90");
    expect(await saveProduct({}, form)).toMatchObject({ status: "success" });
    expect(mocks.product.create.mock.calls[0][0].data).toMatchObject({ machineMinutes: 90, machineTimeUnit: "hours", manualPrice: "149.50", suggestedPrice: "3.58" });
  });
  it("clears an existing manual price when returning to suggested pricing", async () => {
    const form = data(); form.set("productId", "product"); form.set("manualPrice", "");
    expect(await saveProduct({}, form)).toMatchObject({ status: "success" });
    expect(mocks.product.update.mock.calls[0][0].data.manualPrice).toBeNull();
  });
  it.each(["-1", "0", "1.234", "NaN", "10000000000"])("rejects invalid manual prices on the server: %s", async value => {
    const form = data(); form.set("manualPrice", value);
    expect(await saveProduct({}, form)).toMatchObject({ status: "error" });
    expect(mocks.product.create).not.toHaveBeenCalled();
  });
  it("rejects missing or foreign categories inside the business transaction", async () => {
    mocks.productCategory.findFirst.mockResolvedValue(null);
    expect(await saveProduct({}, data())).toMatchObject({ status: "error", message: expect.stringContaining("categoría activa") });
    expect(mocks.productCategory.findFirst).toHaveBeenCalledWith({ where: { businessId: "business", name: "Parts" } });
    expect(mocks.product.create).not.toHaveBeenCalled();
  });
  it("rejects an inactive category on a new product", async () => {
    mocks.productCategory.findFirst.mockResolvedValue({ name: "Parts", isActive: false });
    expect(await saveProduct({}, data())).toMatchObject({ status: "error" });
    expect(mocks.product.create).not.toHaveBeenCalled();
  });
  it("preserves an inactive category already assigned to the edited product", async () => {
    mocks.productCategory.findFirst.mockResolvedValue({ name: "Parts", isActive: false });
    mocks.product.findFirst.mockResolvedValue({ ...product, category: "Parts" });
    const form = data(); form.set("productId", "product");
    expect(await saveProduct({}, form)).toMatchObject({ status: "success" });
    expect(mocks.product.update).toHaveBeenCalled();
  });
  it("rejects switching an existing product to a different inactive category", async () => {
    mocks.productCategory.findFirst.mockResolvedValue({ name: "Parts", isActive: false });
    mocks.product.findFirst.mockResolvedValue({ ...product, category: "Other" });
    const form = data(); form.set("productId", "product");
    expect(await saveProduct({}, form)).toMatchObject({ status: "error" });
    expect(mocks.product.update).not.toHaveBeenCalled();
  });
  it("rejects raw files before saving the product", async () => {
    const form = data(); form.append("images", new File(["bytes"], "image.jpg", { type: "image/jpeg" }));
    expect((await saveProduct({}, form)).status).toBe("error");
    expect(mocks.product.create).not.toHaveBeenCalled();
  });
  it("rejects arbitrary URLs, duplicate references and more than five images", async () => {
    for (const ids of [["https://example.com/image.jpg"], [imageId, imageId], Array.from({ length: 6 }, (_, i) => imageId.slice(0, -1) + i)]) {
      expect((await saveProduct({}, data(ids))).status).toBe("error");
    }
    expect(mocks.product.create).not.toHaveBeenCalled();
  });
  it.each(["unvalidated", "foreign", "expired", "missing"])("rejects a %s upload before product creation", async kind => {
    const value = ticket();
    const row = kind === "unvalidated" ? { ...value, validatedAt: null }
      : kind === "foreign" ? { ...value, userId: "someone-else" }
      : { ...value, expiresAt: new Date(0) };
    mocks.productImageUpload.findMany.mockResolvedValue(kind === "missing" ? [] : [row]);
    expect((await saveProduct({}, data([imageId]))).status).toBe("error");
    expect(mocks.product.create).not.toHaveBeenCalled();
  });
  it("attaches five validated references without receiving file bytes", async () => {
    const ids = Array.from({ length: 5 }, (_, i) => imageId.slice(0, -1) + i);
    mocks.productImageUpload.findMany.mockResolvedValue(ids.map(id => ticket(id)));
    expect(await saveProduct({}, data(ids))).toMatchObject({ status: "success", productId: "product", imageCount: 5 });
    expect(mocks.productImage.create).toHaveBeenCalledTimes(5);
    expect(mocks.productImageUpload.update).toHaveBeenCalledTimes(5);
    expect(mocks.productImage.create.mock.calls[0][0].data.storagePath).toMatch(/\/image\.jpg$/);
  });
  it("counts existing images under the transaction before attaching more", async () => {
    mocks.productImageUpload.findMany.mockResolvedValue([ticket()]);
    mocks.productImage.findMany.mockResolvedValue(Array.from({ length: 5 }, (_, position) => ({ id: `old-${position}`, position })));
    expect((await saveProduct({}, data([imageId]))).status).toBe("error");
    expect(mocks.productImage.create).not.toHaveBeenCalled();
  });
  it("reuses the first product after a lost creation response", async () => {
    mocks.productImageUpload.findMany.mockResolvedValue([{ ...ticket(), productId: "product", consumedAt: new Date() }]);
    mocks.productImage.findMany.mockResolvedValue([{ id: imageId, position: 0 }]);
    expect(await saveProduct({}, data([imageId]))).toMatchObject({ status: "success", productId: "product", imageCount: 1 });
    expect(mocks.product.create).not.toHaveBeenCalled();
    expect(mocks.productImage.create).not.toHaveBeenCalled();
    expect(mocks.product.update).toHaveBeenCalledTimes(1);
  });
  it("does not reuse a consumed reference after its image was removed", async () => {
    mocks.productImageUpload.findMany.mockResolvedValue([{ ...ticket(), productId: "product", consumedAt: new Date() }]);
    expect((await saveProduct({}, data([imageId]))).status).toBe("error");
    expect(mocks.productImage.create).not.toHaveBeenCalled();
  });
});
