import { describe, expect, it } from "vitest";
import { filterProducts } from "./filter-products";

const products = [
  { name: "Lámpara lunar", category: "Decoración", publicDescription: "Luz personalizada" },
  { name: "Soporte", category: "Oficina", publicDescription: null },
];

describe("catalog discovery", () => {
  it("shows everything before filtering", () => expect(filterProducts(products, "", null)).toEqual(products));
  it("ignores accents, case and extra whitespace", () => expect(filterProducts(products, "  LAMPARA   lunar ", null)).toEqual([products[0]]));
  it("searches descriptions and categories", () => expect(filterProducts(products, "luz decoracion", null)).toEqual([products[0]]));
  it("combines category and search", () => expect(filterProducts(products, "lunar", "Oficina")).toEqual([]));
  it("handles missing descriptions", () => expect(filterProducts(products, "soporte", "Oficina")).toEqual([products[1]]));
});
