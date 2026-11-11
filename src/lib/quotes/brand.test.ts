import { readFile } from "node:fs/promises";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { prepareQuoteLogo } from "./brand";

const asset = new URL("../../../public/brand/nexus-02-horizontal-dark.png", import.meta.url);

describe("quotation logo cleanup", () => {
  it("removes the PDF alpha mask and matches the exact navy header background", async () => {
    const cleaned = await prepareQuoteLogo(await readFile(asset));
    const { data, info } = await sharp(cleaned).raw().toBuffer({ resolveWithObject: true });
    expect(info.channels).toBe(3);
    expect([info.width, info.height]).toEqual([371, 143]);
    expect([...data.subarray(0, 3)]).toEqual([11, 36, 56]);
  });
  it("removes the pale blue edge fringe without changing the original asset", async () => {
    const source = await readFile(asset);
    const original = Buffer.from(source);
    const { data, info } = await sharp(await prepareQuoteLogo(source)).raw().toBuffer({ resolveWithObject: true });
    // Known contaminated outer-edge pixel in the supplied artwork: RGBA
    // [216,235,249,200] previously produced a near-white outline on navy.
    const edge = (18 * info.width + 80) * 3;
    expect(data[edge]).toBeLessThan(40);
    expect(data[edge + 1]).toBeLessThan(100);
    expect(data[edge + 2]).toBeLessThan(130);
    expect(source.equals(original)).toBe(true);
    expect((await readFile(asset)).equals(original)).toBe(true);
  });
  it("preserves opaque white artwork, the wordmark and the orange accent", async () => {
    const source = await readFile(asset);
    const original = await sharp(source).ensureAlpha().raw().toBuffer();
    const cleaned = await sharp(await prepareQuoteLogo(source)).raw().toBuffer();
    let white = 0, orange = 0;
    for (let i = 0; i < original.length; i += 4) {
      if (original[i + 3] !== 255) continue;
      const isWhite = Math.min(original[i], original[i + 1], original[i + 2]) >= 245;
      const isOrange = original[i] > 200 && original[i + 1] > 80 && original[i + 1] < 200 && original[i + 2] < 80;
      if (!isWhite && !isOrange) continue;
      if (isWhite) white++; else orange++;
      expect([...cleaned.subarray(i / 4 * 3, i / 4 * 3 + 3)]).toEqual([...original.subarray(i, i + 3)]);
    }
    expect(white).toBeGreaterThan(1000);
    expect(orange).toBeGreaterThan(100);
  });
});
