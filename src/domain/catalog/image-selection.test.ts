import { describe, expect, it } from "vitest";
import { MAX_PRODUCT_IMAGE_BYTES } from "./image-upload";
import { appendProductImages } from "./image-selection";

const photo = (name = "image.jpg", type = "image/jpeg", bytes = 4) => new File([new Uint8Array(bytes)], name, { type });

describe("incremental product photos", () => {
  it("accumulates individual camera captures even when their filenames match", () => {
    const first = photo(), second = photo();
    const selected = appendProductImages([], [first], 0);
    const next = appendProductImages(selected.files, [second], 0);
    expect(next.files).toEqual([first, second]);
    expect(next.error).toBe("");
  });

  it("accepts gallery batches up to five photos including existing images", () => {
    const selected = [photo()];
    expect(appendProductImages(selected, [photo(), photo()], 2).files).toHaveLength(3);
    const overflow = appendProductImages(selected, [photo(), photo(), photo()], 2);
    expect(overflow.files).toBe(selected);
    expect(overflow.error).toContain("2 imágenes adicionales");
  });

  it("keeps the selection when the picker is canceled or a limit is reached", () => {
    const selected = [photo()];
    expect(appendProductImages(selected, [], 0).files).toBe(selected);
    const overflow = appendProductImages(selected, [photo()], 4);
    expect(overflow.files).toBe(selected);
    expect(overflow.error).toContain("0 imágenes adicionales");
  });

  it.each([
    ["image/heic", 4], ["image/jpeg", 0], ["image/jpeg", MAX_PRODUCT_IMAGE_BYTES + 1],
  ])("preserves previous photos when a new %s file of %s bytes is invalid", (type, bytes) => {
    const selected = [photo()];
    const result = appendProductImages(selected, [photo("invalid", type, bytes)], 0);
    expect(result.files).toBe(selected);
    expect(result.error).toContain("máximo 5 MB");
  });

  it("allows a new photo after removing one from a full selection", () => {
    const selected = Array.from({ length: 5 }, (_, index) => photo(`${index}.jpg`));
    const remaining = selected.filter((_, index) => index !== 2);
    const replacement = photo("new.jpg");
    const result = appendProductImages(remaining, [replacement], 0);
    expect(result.files).toEqual([...remaining, replacement]);
    expect(result.files).not.toContain(selected[2]);
  });
});
