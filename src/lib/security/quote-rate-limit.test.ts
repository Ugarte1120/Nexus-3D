import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { Prisma } from "@/generated/prisma/client";

const mocks = vi.hoisted(() => ({ getPrisma: vi.fn() }));
vi.mock("@/db/client", () => ({ getPrisma: mocks.getPrisma }));
import { allowQuoteSubmission, rateLimitStatement } from "./quote-rate-limit";

const db = new PGlite();
beforeAll(async () => {
  await db.exec('CREATE TABLE request_rate_limits (key varchar(100) PRIMARY KEY, count integer NOT NULL CHECK (count > 0), "resetAt" timestamptz NOT NULL)');
}, 30_000);
afterAll(async () => { await db.close(); });
beforeEach(async () => {
  await db.exec("TRUNCATE request_rate_limits");
  mocks.getPrisma.mockReturnValue({
    $transaction: (work: (tx: unknown) => Promise<unknown>) => db.transaction(tx => work({
      $queryRaw: async (query: Prisma.Sql) => (await tx.query(query.text, query.values)).rows,
      requestRateLimit: { deleteMany: async ({ where }: { where: { resetAt: { lt: Date } } }) => tx.query('DELETE FROM request_rate_limits WHERE "resetAt" < $1', [where.resetAt.lt.toISOString()]) },
    })),
  });
});

describe("persistent quote limits with real PostgreSQL statements", () => {
  it("allows five attempts per normalized contact, then blocks retries", async () => {
    for (let i = 0; i < 5; i++) expect(await allowQuoteSubmission("Customer@example.com", null)).toBe(true);
    expect(await allowQuoteSubmission("customer@example.com", null)).toBe(false);
    expect(await allowQuoteSubmission("other@example.com", null)).toBe(true);
    expect((await db.query<{ key: string }>("SELECT key FROM request_rate_limits")).rows.every(row => !row.key.includes("@"))).toBe(true);
  });
  it("normalizes phone formatting and independently checks both contacts", async () => {
    for (let i = 0; i < 5; i++) expect(await allowQuoteSubmission(`person${i}@example.com`, "+52 123 456 7890")).toBe(true);
    expect(await allowQuoteSubmission("new@example.com", "521234567890")).toBe(false);
  });
  it("bounds rotating contact keys with a global budget", async () => {
    for (let i = 0; i < 60; i++) expect(await allowQuoteSubmission(`person${i}@example.com`, null)).toBe(true);
    expect(await allowQuoteSubmission("person61@example.com", null)).toBe(false);
    expect((await db.query("SELECT key FROM request_rate_limits")).rows).toHaveLength(61);
  });
  it("atomically caps competing SQL increments and saturates denied counters", async () => {
    const statement = rateLimitStatement("test", 5, 60);
    const results = await Promise.all(Array.from({ length: 12 }, () => db.query<{ allowed: boolean }>(statement.text, statement.values)));
    expect(results.filter(result => result.rows[0].allowed)).toHaveLength(5);
    expect((await db.query<{ count: number }>("SELECT count FROM request_rate_limits WHERE key='test'")).rows[0].count).toBe(6);
  });
  it("resets expired windows and removes expired historical contacts", async () => {
    for (let i = 0; i < 5; i++) await allowQuoteSubmission("person@example.com", null);
    await db.exec('UPDATE request_rate_limits SET "resetAt" = now() - interval \'1 second\'');
    expect(await allowQuoteSubmission("person@example.com", null)).toBe(true);
    await db.exec("INSERT INTO request_rate_limits VALUES ('old',1,now()-interval '2 days')");
    await allowQuoteSubmission("person@example.com", null);
    expect((await db.query("SELECT * FROM request_rate_limits WHERE key='old'")).rows).toHaveLength(0);
  });
  it("fails closed when the shared persistence is unavailable", async () => {
    mocks.getPrisma.mockReturnValue({ $transaction: async () => { throw new Error("offline"); } });
    await expect(allowQuoteSubmission("person@example.com", null)).rejects.toThrow("offline");
  });
});
