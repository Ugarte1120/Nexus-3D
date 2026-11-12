import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CategoryChange } from "@/domain/catalog/category-changes";

const mocks = vi.hoisted(() => ({
  auth: vi.fn(), transaction: vi.fn(), revalidate: vi.fn(),
  category: { findMany: vi.fn(), create: vi.fn(), update: vi.fn() },
}));
vi.mock("@/lib/auth/require-authenticated-user", () => ({ requireAdministrator: mocks.auth }));
vi.mock("@/db/business-transaction", () => ({ withBusinessTransaction: mocks.transaction }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidate }));
import { saveProductCategories } from "./category-actions";

const current = [
  { id: "one", name: "Figuras", nameKey: "figuras", isActive: true },
  { id: "two", name: "Hogar", nameKey: "hogar", isActive: false },
];
const change = (index = 0, values: Partial<CategoryChange> = {}): CategoryChange => ({
  id: current[index]!.id, name: current[index]!.name, isActive: current[index]!.isActive,
  originalName: current[index]!.name, originalIsActive: current[index]!.isActive, ...values,
});
function form(changes: unknown = [change()]) {
  const data = new FormData(); data.set("categories", JSON.stringify(changes)); return data;
}
beforeEach(() => {
  vi.resetAllMocks();
  mocks.auth.mockResolvedValue({ businessId: "business" });
  mocks.transaction.mockImplementation(async (_id, work) => work({ productCategory: mocks.category }));
  mocks.category.findMany.mockResolvedValue(current.map(category => ({ ...category, _count: { products: 2 } })));
});

describe("atomic category catalog saves", () => {
  it("saves names, status and new categories together under the business lock", async () => {
    const result = await saveProductCategories({}, form([change(0, { name: "  Miniaturas  " }), change(1, { isActive: true }), { name: "  Accesorios  ", isActive: true }]));
    expect(result).toMatchObject({ status: "success", categories: [{ id: "one", productCount: 2 }, { id: "two", productCount: 2 }] });
    expect(mocks.transaction).toHaveBeenCalledExactlyOnceWith("business", expect.any(Function));
    expect(mocks.category.findMany).toHaveBeenCalledWith({ where: { businessId: "business" } });
    expect(mocks.category.update).toHaveBeenCalledWith({ where: { id: "one" }, data: { name: "Miniaturas", nameKey: "miniaturas", isActive: true } });
    expect(mocks.category.update).toHaveBeenCalledWith({ where: { id: "two" }, data: { name: "Hogar", nameKey: "hogar", isActive: true } });
    expect(mocks.category.create).toHaveBeenCalledWith({ data: { businessId: "business", name: "Accesorios", nameKey: "accesorios", isActive: true } });
    expect(mocks.revalidate).toHaveBeenCalledWith("/productos", "layout");
    expect(mocks.revalidate).toHaveBeenCalledWith("/catalogo", "layout");
  });
  it("vacates all renamed keys before assigning final names so swaps succeed", async () => {
    expect(await saveProductCategories({}, form([change(0, { name: "Hogar" }), change(1, { name: "Figuras" })]))).toMatchObject({ status: "success" });
    const calls = mocks.category.update.mock.calls;
    expect(calls).toHaveLength(4);
    for (const call of calls.slice(0, 2)) expect(call[0].data.name).toMatch(/^__category_/);
    expect(calls[2]?.[0].data.name).toBe("Hogar");
    expect(calls[3]?.[0].data.name).toBe("Figuras");
  });
  it("rejects duplicate final names, including inactive and unsubmitted categories", async () => {
    for (const changes of [[change(0, { name: " HOGAR " })], [change(), { name: "figuras", isActive: true }]]) {
      expect(await saveProductCategories({}, form(changes))).toMatchObject({ status: "error", message: expect.stringContaining("mismo nombre") });
    }
    expect(mocks.category.update).not.toHaveBeenCalled();
    expect(mocks.category.create).not.toHaveBeenCalled();
  });
  it("rejects missing and foreign category IDs before writing anything", async () => {
    expect(await saveProductCategories({}, form([change(0, { id: "foreign" })]))).toMatchObject({ status: "error", message: expect.stringContaining("no está disponible") });
    expect(mocks.category.update).not.toHaveBeenCalled();
  });
  it.each([{ originalName: "Old" }, { originalIsActive: false }])("rejects stale edits %s", async values => {
    expect(await saveProductCategories({}, form([change(0, values)]))).toMatchObject({ status: "error", message: expect.stringContaining("otra sesión") });
    expect(mocks.category.update).not.toHaveBeenCalled();
  });
  it("validates the whole batch before starting a transaction", async () => {
    for (const changes of [[], null, [change(), change()], [{ name: "", isActive: true }], [{ name: "x".repeat(81), isActive: true }], [{ name: "Name", isActive: "false" }], [{ id: "one", name: "Name", isActive: true }]]) {
      expect(await saveProductCategories({}, form(changes))).toMatchObject({ status: "error" });
    }
    expect(mocks.transaction).not.toHaveBeenCalled();
  });
  it("handles malformed payloads without writing", async () => {
    const data = form(); data.set("categories", "{");
    expect(await saveProductCategories({}, data)).toMatchObject({ status: "error" });
    expect(mocks.transaction).not.toHaveBeenCalled();
  });
  it("does not claim success or invalidate pages when a write fails", async () => {
    mocks.category.create.mockRejectedValue(new Error("offline"));
    expect(await saveProductCategories({}, form([change(), { name: "New", isActive: true }]))).toMatchObject({ status: "error" });
    expect(mocks.revalidate).not.toHaveBeenCalled();
  });
  it("requires administrator access before accessing data", async () => {
    mocks.auth.mockRejectedValue(new Error("Unauthorized"));
    await expect(saveProductCategories({}, form())).rejects.toThrow("Unauthorized");
    expect(mocks.transaction).not.toHaveBeenCalled();
  });
});
