import { createHash, randomBytes } from "node:crypto";

export function createAccountToken() {
  const token = randomBytes(32).toString("base64url");
  return { token, tokenHash: hashAccountToken(token) };
}

export function hashAccountToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function validAccountToken(token: unknown): token is string {
  return typeof token === "string" && /^[A-Za-z0-9_-]{43}$/.test(token);
}

export function accountLinkUrl(token: string): string {
  const configured = process.env.NEXUS_APP_URL;
  if (!configured && process.env.NODE_ENV === "production") {
    throw new Error("Configura NEXUS_APP_URL con la URL pública de la aplicación.");
  }
  const url = new URL(configured || "http://localhost:3000");
  if ((url.protocol !== "https:" && !(url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname)))
    || url.username || url.password || url.search || url.hash || url.pathname !== "/") {
    throw new Error("NEXUS_APP_URL debe ser un origen HTTPS válido (HTTP solo en localhost).");
  }
  // Fragments are not sent in HTTP requests, access logs, or Referer headers.
  return `${url.origin}/auth/invitacion#token=${token}`;
}
