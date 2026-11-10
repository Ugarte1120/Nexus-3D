import { describe, expect, it } from "vitest";
import config from "../../../next.config";
import { MAX_PRODUCT_IMAGE_BYTES, productImageExtension, validateImageDescriptors } from "./image-upload";

describe("product upload boundaries", () => {
  it("accepts supported signatures only when the MIME type agrees", () => {
    expect(productImageExtension(new Uint8Array([255, 216, 255, 1]), "image/jpeg")).toBe("jpg");
    expect(productImageExtension(new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), "image/png")).toBe("png");
    expect(productImageExtension(new TextEncoder().encode("RIFF0000WEBP"), "image/webp")).toBe("webp");
    expect(productImageExtension(new TextEncoder().encode("<svg>forged</svg>"), "image/png")).toBeNull();
    expect(productImageExtension(new Uint8Array([255, 216, 255]), "image/png")).toBeNull();
  });
  it("accepts exactly 5 MiB but rejects larger files", () => {
    const bytes = new Uint8Array(MAX_PRODUCT_IMAGE_BYTES); bytes.set([255, 216, 255]);
    expect(productImageExtension(bytes, "image/jpeg")).toBe("jpg");
    expect(productImageExtension(new Uint8Array(MAX_PRODUCT_IMAGE_BYTES + 1), "image/jpeg")).toBeNull();
  });
  it("retains small Vercel-compatible server bodies while allowing five 5 MiB descriptors", () => {
    expect(config.experimental?.serverActions?.bodySizeLimit).toBe("3mb");
    expect(config.experimental?.proxyClientMaxBodySize).toBe("3mb");
    expect(() => validateImageDescriptors(Array.from({ length: 5 }, () => ({ size: MAX_PRODUCT_IMAGE_BYTES, type: "image/jpeg" })))).not.toThrow();
    expect(() => validateImageDescriptors([{ size: MAX_PRODUCT_IMAGE_BYTES + 1, type: "image/jpeg" }])).toThrow();
    expect(() => validateImageDescriptors([{ size: 0, type: "image/jpeg" }])).toThrow();
    expect(() => validateImageDescriptors(Array.from({ length: 6 }, () => ({ size: 1, type: "image/jpeg" })))).toThrow();
    expect(() => validateImageDescriptors([{ size: 10, type: "image/svg+xml" }])).toThrow();
  });
});
