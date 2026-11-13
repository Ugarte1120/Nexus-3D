import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { normalizeIdeaReference } from "./idea-references";

describe("private idea image normalization", () => {
  it("decodes real images, scales them down and strips metadata", async () => {
    const bytes = await sharp({ create: { width: 2000, height: 1000, channels: 3, background: "red" } }).withMetadata().png().toBuffer();
    const result = await normalizeIdeaReference(new File([new Uint8Array(bytes)], "test.png", { type: "image/png" }));
    const metadata = await sharp(result).metadata();
    expect(metadata.format).toBe("webp");
    expect(metadata.width).toBe(1600);
    expect(metadata.height).toBe(800);
    expect(metadata.exif).toBeUndefined();
    expect(metadata.icc).toBeUndefined();
  });
  it("rejects malformed files and MIME spoofing", async () => {
    const png = await sharp({ create: { width: 1, height: 1, channels: 3, background: "red" } }).png().toBuffer();
    for (const file of [new File(["not an image"], "fake.jpg", { type: "image/jpeg" }), new File([new Uint8Array(png)], "fake.jpg", { type: "image/jpeg" })]) {
      await expect(normalizeIdeaReference(file)).rejects.toThrow("imagen válida");
    }
  });
});
