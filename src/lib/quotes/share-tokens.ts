import { createHash, randomBytes } from "node:crypto";
import { appOrigin } from "@/lib/app-origin";

export function hashQuoteShareToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export function validQuoteShareToken(token: string) {
  return /^[A-Za-z0-9_-]{43}$/.test(token);
}

export function createQuoteShareLink(now = new Date()) {
  const token = randomBytes(32).toString("base64url");
  return {
    tokenHash: hashQuoteShareToken(token),
    url: `${appOrigin()}/cotizacion/${token}`,
    expiresAt: new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000),
  };
}
