import { PGlite } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const db = new PGlite();
const root = "00000000-0000-4000-8000-000000000001";
const next = "00000000-0000-4000-8000-000000000002";
const third = "00000000-0000-4000-8000-000000000003";

beforeAll(async () => {
  await db.exec(`CREATE TABLE quotes (id uuid PRIMARY KEY, status text, revision integer NOT NULL DEFAULT 1, "issuedPdf" bytea, notes text);
    INSERT INTO quotes(id,status,revision,"issuedPdf",notes) VALUES ('${root}','ACCEPTED',9,decode('010203','hex'),'Original public comment');`);
  await db.exec(await readFile(new URL("../../../prisma/migrations/20261112170000_quote_versions/migration.sql", import.meta.url), "utf8"));
}, 30_000);
afterAll(async () => { await db.close(); });

describe("commercial quotation version migration", () => {
  it("preserves legacy acceptance, PDF, notes and edit revision while initializing commercial version 1", async () => {
    const row = (await db.query('SELECT status,revision,notes,"versionNumber","rootQuoteId","previousVersionId","supersededAt",encode("issuedPdf",\'hex\') AS pdf FROM quotes WHERE id=$1', [root])).rows[0];
    expect(row).toEqual({ status: "ACCEPTED", revision: 9, notes: "Original public comment", versionNumber: 1, rootQuoteId: null, previousVersionId: null, supersededAt: null, pdf: "010203" });
  });
  it("links new drafts without modifying the preceding document", async () => {
    await db.query('INSERT INTO quotes(id,status,"versionNumber","rootQuoteId","previousVersionId","adjustmentReason") VALUES ($1,\'DRAFT\',2,$2,$2,\'Negotiated finish\')', [next, root]);
    expect((await db.query('SELECT status,"issuedPdf","supersededAt" FROM quotes WHERE id=$1', [next])).rows[0]).toMatchObject({ status: "DRAFT", issuedPdf: null, supersededAt: null });
    expect((await db.query('SELECT status,"supersededAt" FROM quotes WHERE id=$1', [root])).rows[0]).toEqual({ status: "ACCEPTED", supersededAt: null });
  });
  it("prevents branching successors, duplicate family version numbers and broken lineage", async () => {
    await expect(db.query('INSERT INTO quotes(id,"versionNumber","rootQuoteId","previousVersionId") VALUES ($1,3,$2,$2)', [third, root])).rejects.toThrow("unique");
    await expect(db.query('INSERT INTO quotes(id,"versionNumber","rootQuoteId","previousVersionId") VALUES ($1,2,$2,$3)', [third, root, next])).rejects.toThrow("unique");
    await expect(db.query('INSERT INTO quotes(id,"versionNumber") VALUES ($1,2)', [third])).rejects.toThrow("check constraint");
    await expect(db.query('DELETE FROM quotes WHERE id=$1', [root])).rejects.toThrow("foreign key constraint");
  });
  it("rolls back replacement when archiving the successor fails", async () => {
    await db.exec("BEGIN");
    await db.query('UPDATE quotes SET "supersededAt"=now() WHERE id=$1', [root]);
    await expect(db.query('UPDATE quotes SET "versionNumber"=0 WHERE id=$1', [next])).rejects.toThrow("check constraint");
    await db.exec("ROLLBACK");
    expect((await db.query('SELECT "supersededAt" FROM quotes WHERE id=$1', [root])).rows[0]).toEqual({ supersededAt: null });
  });
});
