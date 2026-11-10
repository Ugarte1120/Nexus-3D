export const MAX_AVATAR_BYTES = 2 * 1024 * 1024;
export const INVITATION_LIFETIME_MS = 24 * 60 * 60 * 1000;
export const RECOVERY_LIFETIME_MS = 60 * 60 * 1000;

export function normalizeEmail(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const email = value.trim().toLowerCase();
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null;
}

export function validatePassword(password: unknown, confirmation: unknown): string | null {
  if (typeof password !== "string" || password.length < 12 || password.length > 128) {
    return "La contraseña debe tener entre 12 y 128 caracteres.";
  }
  if (password !== confirmation) return "Las contraseñas no coinciden.";
  return null;
}

export function userInitials(name: string): string {
  return name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map(part => [...part][0]).join("").toUpperCase() || "N";
}

export function isUsableAccountLink(
  link: { expiresAt: Date; usedAt: Date | null; revokedAt: Date | null },
  now = new Date(),
): boolean {
  return !link.usedAt && !link.revokedAt && link.expiresAt > now;
}

export function avatarExtension(bytes: Uint8Array, mime: string): string | null {
  if (bytes.length === 0 || bytes.length > MAX_AVATAR_BYTES) return null;
  if (mime === "image/jpeg" && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "jpg";
  if (mime === "image/png" && [137, 80, 78, 71, 13, 10, 26, 10].every((value, i) => bytes[i] === value)) return "png";
  const ascii = (start: number, end: number) => String.fromCharCode(...bytes.slice(start, end));
  if (mime === "image/webp" && ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "webp";
  return null;
}
