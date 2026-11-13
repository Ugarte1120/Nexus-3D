import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { addToList, clearSubmittedItems, readList, removeListItem, updateListItem } from "./quote-list-store";

const key = "nexus:quote-list:v1";
const product = { id: "first", name: "First product", slug: "first" };
const values = new Map<string, string>();
let storage: { getItem: ReturnType<typeof vi.fn>; setItem: ReturnType<typeof vi.fn> };
const current = () => readList(values.get(key) ?? "[]");

beforeEach(() => {
  values.clear();
  storage = { getItem: vi.fn((key: string) => values.get(key) ?? null), setItem: vi.fn((key: string, value: string) => { values.set(key, value); }) };
  vi.stubGlobal("window", { localStorage: storage, dispatchEvent: vi.fn() });
  // Reset the module's in-memory fallback after any storage-denial test.
  clearSubmittedItems([]);
});
afterEach(() => vi.unstubAllGlobals());

describe("persistent quotation selection", () => {
  it("preserves product photographs through edits and storage reads", () => {
    const withImage = { ...product, image: { url: "/brand/favicon-transparent.png", alt: "First product" } };
    addToList(withImage);
    updateListItem(product.id, { quantity: 2, message: "Blue" });
    expect(current()).toEqual([{ ...withImage, quantity: 2, message: "Blue" }]);
  });
  it("keeps legacy selections and ignores malformed optional photos", () => {
    const legacy = { ...product, quantity: 2, message: "Keep this" };
    expect(readList(JSON.stringify([legacy]))).toEqual([legacy]);
    expect(readList(JSON.stringify([{ ...legacy, image: { url: 123, alt: null } }]))).toEqual([legacy]);
  });
  it("adds products only once and preserves changes while browsing", () => {
    addToList(product); addToList(product);
    updateListItem(product.id, { quantity: 3, message: "Blue" });
    addToList({ id: "second", name: "Second", slug: "second" });
    expect(current()).toEqual([{ ...product, quantity: 3, message: "Blue" }, { id: "second", name: "Second", slug: "second", quantity: 1, message: "" }]);
    removeListItem(product.id);
    expect(current()).toHaveLength(1);
  });
  it("clears submitted items without losing additions or edits from another tab", () => {
    addToList(product);
    const submitted = current();
    addToList({ id: "second", name: "Second", slug: "second" });
    updateListItem(product.id, { quantity: 2 });
    clearSubmittedItems(submitted);
    expect(current()).toHaveLength(2);
    clearSubmittedItems(current().filter(item => item.id === product.id));
    expect(current().map(item => item.id)).toEqual(["second"]);
  });
  it("limits the selection to 30 distinct products", () => {
    for (let index = 0; index < 31; index++) addToList({ id: String(index), name: "Product", slug: "product" });
    expect(current()).toHaveLength(30);
  });
  it.each(["broken json", "null", "{}", '[{"id":"one","quantity":0}]'])("recovers safely from corrupt browser storage: %s", raw => {
    expect(readList(raw)).toEqual([]);
  });
  it("continues in memory if browser storage cannot be written", () => {
    storage.setItem.mockImplementation(() => { throw new Error("Storage denied"); });
    expect(() => { addToList(product); updateListItem(product.id, { quantity: 4 }); }).not.toThrow();
    storage.setItem.mockImplementation((key: string, value: string) => { values.set(key, value); });
    clearSubmittedItems([]);
    expect(current()).toEqual([{ ...product, quantity: 4, message: "" }]);
  });
});
