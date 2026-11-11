import { PGlite } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const db = new PGlite();
const quoteId = "00000000-0000-4000-8000-000000000001";
const linkId = "00000000-0000-4000-8000-000000000002";

beforeAll(async () => {
  await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE TABLE quotes (id uuid PRIMARY KEY); INSERT INTO quotes VALUES ('${quoteId}');`);
  await db.exec(await readFile(new URL("../../../prisma/migrations/20261111160000_quote_share_links/migration.sql", import.meta.url), "utf8"));
}, 30_000);
afterAll(async () => { await db.close(); });

describe("quotation share link migration", () => {
  it("supports multiple independent links but prevents duplicate tokens and orphan quotations", async () => {
    await db.query('INSERT INTO quote_share_links (id, "quoteId", "tokenHash", "expiresAt") VALUES ($1, $2, $3, now() + interval \'30 days\')', [linkId, quoteId, "a".repeat(64)]);
    await expect(db.query('INSERT INTO quote_share_links (id, "quoteId", "tokenHash", "expiresAt") VALUES ($1, $2, $3, now())', ["00000000-0000-4000-8000-000000000003", quoteId, "a".repeat(64)])).rejects.toThrow("unique");
    await expect(db.query('INSERT INTO quote_share_links (id, "quoteId", "tokenHash", "expiresAt") VALUES ($1, $2, $3, now())', ["00000000-0000-4000-8000-000000000004", linkId, "b".repeat(64)])).rejects.toThrow("foreign key");
    await db.query('INSERT INTO quote_share_links (id, "quoteId", "tokenHash", "expiresAt") VALUES ($1, $2, $3, now() - interval \'1 day\')', ["00000000-0000-4000-8000-000000000005", quoteId, "b".repeat(64)]);
    expect((await db.query('SELECT id FROM quote_share_links WHERE "expiresAt" > now()')).rows).toEqual([{ id: linkId }]);
  });
  it.each(["anon", "authenticated"])("denies direct database access to %s", async role => {
    await db.exec(`SET ROLE ${role}`);
    try {
      await expect(db.query("SELECT * FROM quote_share_links")).rejects.toThrow("permission denied");
      await expect(db.query("DELETE FROM quote_share_links")).rejects.toThrow("permission denied");
    } finally {
      await db.exec("RESET ROLE");
    }
  });
  it("removes capabilities when the parent quotation is deleted", async () => {
    await db.query("DELETE FROM quotes WHERE id = $1", [quoteId]);
    expect((await db.query("SELECT * FROM quote_share_links")).rows).toEqual([]);
  });
});
