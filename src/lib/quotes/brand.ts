import sharp from "sharp";

export const QUOTE_HEADER_COLOR = "#0b2438";

// The supplied raster has white-matted blue edge pixels with overstated alpha.
// Correct only exposed blue edges; preserve the white wordmark/diagonal and all
// interior artwork. Work on a copy, never rewrite the original brand asset.
export async function prepareQuoteLogo(source: Buffer) {
  const { data, info } = await sharp(source).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const output = Buffer.from(data);
  const { width, height } = info;
  const index = (x: number, y: number) => (y * width + x) * 4;
  const alpha = (x: number, y: number) => x < 0 || y < 0 || x >= width || y >= height ? 0 : data[index(x, y) + 3];
  const blue = (i: number) => data[i + 2] - data[i] > 20 && data[i + 2] > data[i + 1];
  const neighbors = [-1, 0, 1].flatMap(y => [-1, 0, 1].map(x => [x, y] as const));

  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const i = index(x, y);
    if (!data[i + 3] || !blue(i)) continue;
    if (!neighbors.some(([dx, dy]) => alpha(x + dx, y + dy) < 64)) continue;
    let sample = -1;
    let distance = Infinity;
    for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
      const sx = x + dx, sy = y + dy;
      const candidateDistance = dx * dx + dy * dy;
      if (!candidateDistance || candidateDistance >= distance || alpha(sx, sy) !== 255) continue;
      const candidate = index(sx, sy);
      if (!blue(candidate) || !neighbors.every(([nx, ny]) => alpha(sx + nx, sy + ny) === 255)) continue;
      sample = candidate; distance = candidateDistance;
    }
    if (sample < 0) continue;
    let numerator = 0, denominator = 0;
    for (let channel = 0; channel < 3; channel++) {
      const foreground = 255 - data[sample + channel];
      numerator += (255 - data[i + channel]) * foreground;
      denominator += foreground * foreground;
    }
    const coverage = Math.max(0, Math.min(1, numerator / denominator));
    for (let channel = 0; channel < 3; channel++) output[i + channel] = data[sample + channel];
    output[i + 3] = Math.round(Math.min(data[i + 3] / 255, coverage) * 255);
  }

  // Match the PDF header exactly; avoiding a PDF alpha mask also prevents pale
  // interpolation fringes in different PDF viewers.
  return sharp(output, { raw: { width, height, channels: 4 } })
    .flatten({ background: QUOTE_HEADER_COLOR }).png().toBuffer();
}
