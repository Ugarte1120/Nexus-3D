import { describe, expect, it } from "vitest";
import {
  toDisplayedMaterialQuantity,
  toStoredMaterialQuantity,
} from "./material-quantity";

describe("material quantity conversion", () => {
  it("converts displayed grams to stored kilograms", () => {
    expect(toStoredMaterialQuantity(30, "KILOGRAM")).toBe(0.03);
  });

  it("converts stored kilograms to displayed grams", () => {
    expect(toDisplayedMaterialQuantity(0.03, "KILOGRAM")).toBe(30);
  });

  it.each(["GRAM", "MILLILITER", "UNIT"] as const)(
    "keeps %s quantities unchanged",
    (unit) => {
      expect(toStoredMaterialQuantity(30, unit)).toBe(30);
      expect(toDisplayedMaterialQuantity(30, unit)).toBe(30);
    },
  );
});
