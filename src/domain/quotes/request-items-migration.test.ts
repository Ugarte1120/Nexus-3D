import { PGlite } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const db = new PGlite();
const productId = "00000000-0000-4000-8000-000000000001";
const secondId = "00000000-0000-4000-8000-000000000002";
const requestId = "00000000-0000-4000-8000-000000000003";
const legacyLargeId = "00000000-0000-4000-8000-000000000004";

beforeAll(async () => {
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated;
    CREATE TABLE products (id uuid PRIMARY KEY);
    CREATE TABLE quote_requests (
      id uuid PRIMARY KEY, "productId" uuid NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      quantity integer NOT NULL CHECK (quantity > 0), message text
    );
    CREATE INDEX "quote_requests_productId_idx" ON quote_requests("productId");
    INSERT INTO products VALUES ('${productId}'), ('${secondId}');
    INSERT INTO quote_requests VALUES ('${requestId}', '${productId}', 5, 'Keep original instructions'), ('${legacyLargeId}', '${productId}', 1000001, 'Legacy large quantity');
  `);
  await db.exec(await readFile(new URL("../../../prisma/migrations/20261112160000_quote_request_items/migration.sql", import.meta.url), "utf8"));
}, 30_000);
afterAll(async () => { await db.close(); });

describe("multi-product quotation request migration", () => {
  it("preserves legacy requests, messages and quantities, including previously unbounded quantities", async () => {
    const rows = (await db.query('SELECT r.id, r.message, i."productId", i.quantity, i.position FROM quote_requests r JOIN quote_request_items i ON i."requestId"=r.id ORDER BY r.id')).rows;
    expect(rows).toEqual([
      { id: requestId, message: "Keep original instructions", productId, quantity: 5, position: 0 },
      { id: legacyLargeId, message: "Legacy large quantity", productId, quantity: 1000001, position: 0 },
    ]);
  });
  it("supports multiple products with independent quantities and instructions", async () => {
    await db.query('INSERT INTO quote_request_items ("requestId", "productId", quantity, message, position) VALUES ($1,$2,3,$3,1)', [requestId, secondId, "Blue"]);
    expect((await db.query('SELECT quantity, message FROM quote_request_items WHERE "requestId"=$1 ORDER BY position', [requestId])).rows).toEqual([{ quantity: 5, message: null }, { quantity: 3, message: "Blue" }]);
  });
  it("prevents repeated products and invalid new quantities", async () => {
    await expect(db.query('INSERT INTO quote_request_items ("requestId", "productId", quantity) VALUES ($1,$2,1)', [requestId, productId])).rejects.toThrow("unique");
    for (const quantity of [0, -1, 1000001]) {
      await expect(db.query('INSERT INTO quote_request_items ("requestId", "productId", quantity) VALUES ($1,$2,$3)', [legacyLargeId, secondId, quantity])).rejects.toThrow("check constraint");
    }
  });
  it("denies anonymous and authenticated direct access", async () => {
    for (const role of ["anon", "authenticated"]) {
      await db.exec(`SET ROLE ${role}`);
      await expect(db.query("SELECT * FROM quote_request_items")).rejects.toThrow("permission denied");
      await db.exec("RESET ROLE");
    }
  });
  it("protects requested products from deletion and cascades only when the request is deleted", async () => {
    await expect(db.query("DELETE FROM products WHERE id=$1", [secondId])).rejects.toThrow("foreign key constraint");
    await db.query("DELETE FROM quote_requests WHERE id=$1", [requestId]);
    expect((await db.query('SELECT * FROM quote_request_items WHERE "requestId"=$1', [requestId])).rows).toHaveLength(0);
  });
});
