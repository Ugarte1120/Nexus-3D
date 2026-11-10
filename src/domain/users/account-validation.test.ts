import { describe, expect, it } from "vitest";
import { avatarExtension, isUsableAccountLink, MAX_AVATAR_BYTES, normalizeEmail, userInitials, validatePassword } from "./account-validation";

describe("account validation", () => {
  it("normalizes email and rejects invalid or oversized values", () => {
    expect(normalizeEmail("  Admin@Example.com ")).toBe("admin@example.com");
    for (const value of [null, "", "a@", "a b@example.com", `${"a".repeat(250)}@example.com`]) expect(normalizeEmail(value)).toBeNull();
  });
  it("enforces a matching password with bounded length", () => {
    expect(validatePassword("long-enough-password", "long-enough-password")).toBeNull();
    expect(validatePassword("short", "short")).toBeTruthy();
    expect(validatePassword("long-enough-password", "other-password")).toBeTruthy();
    expect(validatePassword("x".repeat(129), "x".repeat(129))).toBeTruthy();
    expect(validatePassword(null, null)).toBeTruthy();
  });
  it("uses up to two initials with safe empty and Unicode fallbacks", () => {
    expect(userInitials("  Ana María López ")).toBe("AM");
    expect(userInitials("Érica")).toBe("É");
    expect(userInitials(" ")).toBe("N");
  });
  it("rejects expired, used and revoked links, including exact expiry", () => {
    const now = new Date("2026-11-04T12:00:00Z");
    const link = { expiresAt: new Date("2026-11-05T12:00:00Z"), usedAt: null, revokedAt: null };
    expect(isUsableAccountLink(link, now)).toBe(true);
    expect(isUsableAccountLink({ ...link, usedAt: now }, now)).toBe(false);
    expect(isUsableAccountLink({ ...link, revokedAt: now }, now)).toBe(false);
    expect(isUsableAccountLink({ ...link, expiresAt: now }, now)).toBe(false);
  });
});

describe("avatar validation", () => {
  const png = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
  it("matches MIME types against known file signatures", () => {
    expect(avatarExtension(png, "image/png")).toBe("png");
    expect(avatarExtension(new Uint8Array([255, 216, 255]), "image/jpeg")).toBe("jpg");
    expect(avatarExtension(new TextEncoder().encode("RIFF1234WEBP"), "image/webp")).toBe("webp");
  });
  it("rejects forged MIME types, SVG and empty data", () => {
    expect(avatarExtension(png, "image/jpeg")).toBeNull();
    expect(avatarExtension(new TextEncoder().encode("<svg>"), "image/svg+xml")).toBeNull();
    expect(avatarExtension(new TextEncoder().encode("<script>"), "image/png")).toBeNull();
    expect(avatarExtension(new Uint8Array(), "image/jpeg")).toBeNull();
  });
  it("enforces the 2 MB boundary", () => {
    const atLimit = new Uint8Array(MAX_AVATAR_BYTES);
    atLimit.set(png);
    expect(avatarExtension(atLimit, "image/png")).toBe("png");
    const oversized = new Uint8Array(MAX_AVATAR_BYTES + 1);
    oversized.set(png);
    expect(avatarExtension(oversized, "image/png")).toBeNull();
  });
});
