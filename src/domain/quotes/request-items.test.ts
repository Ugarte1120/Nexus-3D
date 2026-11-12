import { describe, expect, it } from "vitest";
import { parseRequestItems } from "./request-items";

describe("quotation list validation", () => {
  it("normalizes optional instructions and discards untrusted fields", () => {
    expect(parseRequestItems([{ productId: "one", quantity: 2, message: " Blue ", price: 1 }, { productId: "two", quantity: 1 }])).toEqual([{ productId: "one", quantity: 2, message: "Blue" }, { productId: "two", quantity: 1, message: null }]);
  });
  it.each([0, -1, 1.5, 1000001, Infinity, NaN, "2", null])("rejects invalid quantity %s", quantity => {
    expect(() => parseRequestItems([{ productId: "one", quantity }])).toThrow("cantidad");
  });
  it.each([null, {}, [], Array.from({ length: 31 }, (_, index) => ({ productId: String(index), quantity: 1 }))])("rejects empty or oversized lists", value => {
    expect(() => parseRequestItems(value)).toThrow();
  });
  it("rejects repeated products and excessive instructions", () => {
    expect(() => parseRequestItems([{ productId: "one", quantity: 1 }, { productId: "one", quantity: 2 }])).toThrow("repetidos");
    expect(() => parseRequestItems([{ productId: "one", quantity: 1, message: "x".repeat(2001) }])).toThrow("2000");
  });
});
