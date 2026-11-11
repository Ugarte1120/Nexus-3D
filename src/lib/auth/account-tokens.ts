import { createHash, randomBytes } from "node:crypto";
import { appOrigin } from "@/lib/app-origin";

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
  // Fragments are not sent in HTTP requests, access logs, or Referer headers.
  return `${appOrigin()}/auth/invitacion#token=${token}`;
}
