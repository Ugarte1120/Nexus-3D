import "server-only";

import { createHash } from "node:crypto";
import { getPrisma } from "@/db/client";
import { Prisma } from "@/generated/prisma/client";

export function rateLimitStatement(key: string, limit: number, seconds: number) {
  return Prisma.sql`
    INSERT INTO public.request_rate_limits (key, count, "resetAt")
    VALUES (${key}, 1, clock_timestamp() + ${seconds} * interval '1 second')
    ON CONFLICT (key) DO UPDATE SET
      count = CASE WHEN request_rate_limits."resetAt" <= clock_timestamp()
        THEN 1 ELSE LEAST(request_rate_limits.count + 1, ${limit + 1}) END,
      "resetAt" = CASE WHEN request_rate_limits."resetAt" <= clock_timestamp()
        THEN clock_timestamp() + ${seconds} * interval '1 second'
        ELSE request_rate_limits."resetAt" END
    RETURNING count <= ${limit} AS allowed
  `;
}

export async function allowQuoteSubmission(email: string | null, phone: string | null) {
  return getPrisma().$transaction(async tx => {
    // Shared across workers/restarts; never trust caller-supplied forwarding headers.
    // Saturating counters and a global budget bound contact-key growth.
    await tx.requestRateLimit.deleteMany({ where: { resetAt: { lt: new Date(Date.now() - 24 * 60 * 60 * 1000) } } });
    const [global] = await tx.$queryRaw<{ allowed: boolean }[]>(rateLimitStatement("quotes:global", 60, 60));
    if (!global?.allowed) return false;
    const contacts = [
      ...(email ? [`email:${email.trim().toLowerCase()}`] : []),
      ...(phone ? [`phone:${phone.replace(/\D/g, "")}`] : []),
    ];
    for (const contact of contacts.sort()) {
      const key = `quotes:${createHash("sha256").update(contact).digest("hex")}`;
      const [result] = await tx.$queryRaw<{ allowed: boolean }[]>(rateLimitStatement(key, 5, 15 * 60));
      if (!result?.allowed) return false;
    }
    return true;
  }, { isolationLevel: "ReadCommitted" });
}
