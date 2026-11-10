import { describe, expect, it } from "vitest";
import { slugifyProductName } from "./slugify";

describe("slugifyProductName", () => {
  it("creates a URL-safe product slug", () => {
    expect(slugifyProductName("Lámpara Dragón — Grande")).toBe(
      "lampara-dragon-grande",
    );
  });
});
