import { describe, expect, it } from "vitest";
import { filterProducts } from "./filter-products";
import { paginateProducts } from "./paginate-products";

const products = Array.from({ length: 45 }, (_, index) => ({ name: `Product ${index + 1}`, category: index < 25 ? "Decoración" : "Oficina", publicDescription: null }));

describe("catalog pagination", () => {
  it("limits each full page to 20 products without gaps or duplicates", () => {
    const pages = [1, 2, 3].map(page => paginateProducts(products, page));
    expect(pages.map(page => page.items.length)).toEqual([20, 20, 5]);
    expect(pages.flatMap(page => page.items)).toEqual(products);
    expect(pages.map(({ first, last }) => [first, last])).toEqual([[1, 20], [21, 40], [41, 45]]);
    expect(pages[0].totalPages).toBe(3);
  });

  it.each([0, 1, 19, 20])("keeps %i products on a single page", count => {
    const result = paginateProducts(products.slice(0, count), 1);
    expect(result.totalPages).toBe(1);
    expect(result.items).toHaveLength(count);
    expect(result.first).toBe(count ? 1 : 0);
    expect(result.last).toBe(count);
  });

  it("paginates filtered results rather than filtering a page", () => {
    const filtered = filterProducts(products, "", "Oficina");
    const result = paginateProducts(filtered, 1);
    expect(result.items).toEqual(products.slice(25));
    expect(result.totalPages).toBe(1);
  });

  it("clamps pages when the result set shrinks", () => {
    expect(paginateProducts(products.slice(0, 21), 3).page).toBe(2);
    expect(paginateProducts([], 3)).toEqual({ items: [], page: 1, totalPages: 1, first: 0, last: 0 });
  });

  it.each([0, -1, NaN, Infinity])("handles invalid page %s", page => {
    expect(paginateProducts(products, page).page).toBe(1);
  });
});
