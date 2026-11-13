import { PGlite } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const db = new PGlite();
const requestId = "00000000-0000-4000-8000-000000000001";
const referenceId = "00000000-0000-4000-8000-000000000002";

beforeAll(async () => {
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated;
    CREATE TABLE quote_requests (id uuid PRIMARY KEY, message text);
    INSERT INTO quote_requests VALUES ('${requestId}', 'Existing request');
    CREATE SCHEMA storage;
    CREATE TABLE storage.buckets (id text PRIMARY KEY, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
  `);
  await db.exec(await readFile(new URL("../../../prisma/migrations/20261112190000_custom_idea_requests/migration.sql", import.meta.url), "utf8"));
}, 30000);
afterAll(async () => { await db.close(); });

describe("custom idea request migration", () => {
  it("preserves existing requests without changing their type", async () => {
    expect((await db.query('SELECT message, "ideaQuantity" FROM quote_requests')).rows).toEqual([{ message: "Existing request", ideaQuantity: null }]);
  });
  it("bounds custom quantities", async () => {
    for (const quantity of [0, -1, 1000001]) await expect(db.query('UPDATE quote_requests SET "ideaQuantity"=$1', [quantity])).rejects.toThrow("check constraint");
  });
  it("creates a private reference bucket with no public read access", async () => {
    expect((await db.query("SELECT public, allowed_mime_types FROM storage.buckets WHERE id='quote-references'")).rows).toEqual([{ public: false, allowed_mime_types: ["image/webp"] }]);
  });
  it("denies direct anonymous/authenticated access to reference rows", async () => {
    for (const role of ["anon", "authenticated"]) {
      await db.exec(`SET ROLE ${role}`);
      await expect(db.query("SELECT * FROM quote_request_references")).rejects.toThrow("permission denied");
      await db.exec("RESET ROLE");
    }
  });
  it("links references with bounded positions and cascades with the request", async () => {
    await expect(db.query('INSERT INTO quote_request_references VALUES ($1,$2,$3,3)', [referenceId, requestId, "bad.webp"])).rejects.toThrow("check constraint");
    await db.query('INSERT INTO quote_request_references VALUES ($1,$2,$3,0)', [referenceId, requestId, "reference.webp"]);
    await db.query("DELETE FROM quote_requests WHERE id=$1", [requestId]);
    expect((await db.query("SELECT * FROM quote_request_references")).rows).toEqual([]);
  });
});
