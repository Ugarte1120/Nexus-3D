import { describe, expect, it } from "vitest";
import { parseCategoryName } from "./category-name";

describe("category names", () => {
  it("normalizes whitespace and case for duplicate detection", () => {
    expect(parseCategoryName("  Hogar  y\tDecoración\n")).toEqual({ name: "Hogar y Decoración", nameKey: "hogar y decoración" });
  });
  it.each([null, 12, "", " \t ", "x".repeat(81)])("rejects invalid name %s", value => {
    expect(parseCategoryName(value)).toBeNull();
  });
});
