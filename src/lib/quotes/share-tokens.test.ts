import { afterEach, describe, expect, it, vi } from "vitest";
import { createQuoteShareLink, hashQuoteShareToken, validQuoteShareToken } from "./share-tokens";

afterEach(() => vi.unstubAllEnvs());

describe("quotation share capabilities", () => {
  it("creates independent 256-bit tokens and persists only hashes with a 30-day expiry", () => {
    vi.stubEnv("NEXUS_APP_URL", "https://nexus.example.com");
    const now = new Date("2026-11-11T12:00:00Z");
    const link = createQuoteShareLink(now);
    const token = new URL(link.url).pathname.split("/").pop()!;
    expect(validQuoteShareToken(token)).toBe(true);
    expect(token).toHaveLength(43);
    expect(link.tokenHash).toHaveLength(64);
    expect(link.tokenHash).toBe(hashQuoteShareToken(token));
    expect(link.tokenHash).not.toBe(token);
    expect(link.expiresAt.toISOString()).toBe("2026-12-11T12:00:00.000Z");
    expect(createQuoteShareLink(now).url).not.toBe(link.url);
  });
  it.each(["", "short", "a".repeat(44), "/".repeat(43)])("rejects malformed token %s", token => {
    expect(validQuoteShareToken(token)).toBe(false);
  });
  it("requires a trusted HTTPS origin rather than a request-supplied host", () => {
    vi.stubEnv("NEXUS_APP_URL", "http://untrusted.example.com");
    expect(() => createQuoteShareLink()).toThrow("HTTPS");
    vi.stubEnv("NEXUS_APP_URL", "");
    vi.stubEnv("NODE_ENV", "production");
    expect(() => createQuoteShareLink()).toThrow("NEXUS_APP_URL");
  });
});
