import { afterEach, describe, expect, it, vi } from "vitest";
import { accountLinkUrl, createAccountToken, hashAccountToken, validAccountToken } from "./account-tokens";

afterEach(() => vi.unstubAllEnvs());

describe("manual account tokens", () => {
  it("generates random 256-bit URL-safe tokens and persists only a digest", () => {
    const a = createAccountToken();
    const b = createAccountToken();
    expect(validAccountToken(a.token)).toBe(true);
    expect(a.token).not.toBe(b.token);
    expect(a.tokenHash).toHaveLength(64);
    expect(hashAccountToken(a.token)).toBe(a.tokenHash);
    expect(a.tokenHash).not.toBe(a.token);
    for (const value of [null, "", "x".repeat(42), "x".repeat(44), "!".repeat(43)]) expect(validAccountToken(value)).toBe(false);
  });
  it("keeps the token in the fragment rather than request query or path", () => {
    vi.stubEnv("NEXUS_APP_URL", "https://nexus.example.com");
    const { token } = createAccountToken();
    const url = new URL(accountLinkUrl(token));
    expect(url.pathname).toBe("/auth/invitacion");
    expect(url.search).toBe("");
    expect(url.hash).toBe(`#token=${token}`);
  });
  it("rejects unsafe origins and requires explicit production configuration", () => {
    for (const origin of ["http://example.com", "https://user:pass@example.com", "https://example.com/other", "https://example.com?x=1", "javascript:alert(1)"]) {
      vi.stubEnv("NEXUS_APP_URL", origin);
      expect(() => accountLinkUrl("token")).toThrow();
    }
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NEXUS_APP_URL", "");
    expect(() => accountLinkUrl("token")).toThrow();
  });
  it("permits loopback HTTP for development", () => {
    vi.stubEnv("NEXUS_APP_URL", "http://localhost:3000");
    expect(accountLinkUrl("token")).toBe("http://localhost:3000/auth/invitacion#token=token");
  });
});
