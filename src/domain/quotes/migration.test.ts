import { PGlite } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const db = new PGlite();
const quoteId = "00000000-0000-4000-8000-000000000001";
const customerId = "00000000-0000-4000-8000-000000000002";
const businessId = "00000000-0000-4000-8000-000000000003";
const productId = "00000000-0000-4000-8000-000000000004";
const requestId = "00000000-0000-4000-8000-000000000005";

beforeAll(async () => {
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated;
    CREATE TABLE customers (id uuid PRIMARY KEY, "businessId" uuid, name text, email text, phone text);
    CREATE TABLE quotes (id uuid PRIMARY KEY, "businessId" uuid, "customerId" uuid, notes text);
    CREATE TABLE quote_items (id uuid PRIMARY KEY, "quoteId" uuid, "productId" uuid, description text, quantity integer, "unitPrice" decimal(12,2));
    CREATE TABLE product_images (id uuid PRIMARY KEY, "productId" uuid, "storagePath" text, "publicUrl" text, position integer, "createdAt" timestamptz);
    CREATE TABLE quote_requests (id uuid PRIMARY KEY);
    INSERT INTO customers VALUES ('${customerId}', '${businessId}', 'Legacy customer', 'client@example.com', '+52 55 1234 5678');
    INSERT INTO quotes VALUES ('${quoteId}', '${businessId}', '${customerId}', 'Preserve original public observations');
    INSERT INTO quote_items VALUES ('${quoteId}', '${quoteId}', '${productId}', 'Original product', 3, 125.50);
    INSERT INTO product_images VALUES ('${productId}', '${productId}', '${businessId}/image.jpg', 'https://images.example/image.jpg', 0, now());
    INSERT INTO quote_requests VALUES ('${requestId}');
  `);
  await db.exec(await readFile(new URL("../../../prisma/migrations/20261111140000_quote_workflow/migration.sql", import.meta.url), "utf8"));
}, 30_000);
afterAll(async () => { await db.close(); });

describe("quotation workflow migration", () => {
  it("backfills contact snapshots without creating customers or guessing legacy request links", async () => {
    const quote = (await db.query<Record<string, unknown>>("SELECT * FROM quotes")).rows[0];
    expect(quote).toMatchObject({ contactName: "Legacy customer", contactEmail: "client@example.com", contactPhone: "+52 55 1234 5678", notes: "Preserve original public observations", requestId: null, revision: 1, issuedPdf: null, internalNotes: null });
    expect((await db.query("SELECT * FROM customers")).rows).toHaveLength(1);
  });
  it("preserves line prices and snapshots the representative image", async () => {
    const item = (await db.query<Record<string, unknown>>("SELECT * FROM quote_items")).rows[0];
    expect(Number(item.unitPrice)).toBe(125.5);
    expect(item).toMatchObject({ description: "Original product", quantity: 3, imagePath: `${businessId}/image.jpg`, imageUrl: "https://images.example/image.jpg" });
  });
  it("prevents converting the same request into multiple quotes", async () => {
    await db.query('UPDATE quotes SET "requestId"=$1 WHERE id=$2', [requestId, quoteId]);
    await expect(db.query('INSERT INTO quotes(id,"businessId","requestId") VALUES ($1,$2,$3)', [customerId, businessId, requestId])).rejects.toThrow("unique");
    await db.query("DELETE FROM quote_requests WHERE id=$1", [requestId]);
    expect((await db.query<{ requestId: string | null }>('SELECT "requestId" FROM quotes WHERE id=$1', [quoteId])).rows[0].requestId).toBeNull();
  });
  it("denies direct authenticated access to internal activity", async () => {
    await db.exec("SET ROLE authenticated");
    await expect(db.query("SELECT * FROM quote_activity")).rejects.toThrow("permission denied");
    await db.exec("RESET ROLE");
  });
});
