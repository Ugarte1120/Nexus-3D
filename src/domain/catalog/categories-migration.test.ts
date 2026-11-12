import { PGlite } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const db = new PGlite();
const business = "00000000-0000-4000-8000-000000000001";
const other = "00000000-0000-4000-8000-000000000002";
beforeAll(async () => {
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated;
    CREATE TABLE businesses (id UUID PRIMARY KEY);
    CREATE TABLE products (id INTEGER PRIMARY KEY, "businessId" UUID REFERENCES businesses(id), category VARCHAR(80) NOT NULL DEFAULT 'General');
    INSERT INTO businesses VALUES ('${business}'), ('${other}');
    INSERT INTO products VALUES (1, '${business}', '  Figuras   especiales '), (2, '${business}', 'figuras especiales'), (3, '${business}', ''), (4, '${other}', 'Exclusiva');
  `);
  await db.exec(await readFile(new URL("../../../prisma/migrations/20261112180000_product_categories/migration.sql", import.meta.url), "utf8"));
}, 30_000);
afterAll(async () => { await db.close(); });

describe("product category migration", () => {
  it("preserves all legacy products while merging case and whitespace variants", async () => {
    const rows = (await db.query<{ category: string }>('SELECT category FROM products WHERE id IN (1,2)')).rows;
    expect(rows).toHaveLength(2);
    expect(rows[0].category).toBe(rows[1].category);
    expect(rows[0].category.toLowerCase()).toBe("figuras especiales");
    expect((await db.query('SELECT category FROM products WHERE id=3')).rows).toEqual([{ category: "General" }]);
  });
  it("seeds ten base categories for existing and future businesses", async () => {
    expect((await db.query('SELECT count(*)::int AS count FROM product_categories WHERE "businessId"=$1', [other])).rows).toEqual([{ count: 11 }]);
    const fresh = "00000000-0000-4000-8000-000000000003";
    await db.query('INSERT INTO businesses VALUES ($1)', [fresh]);
    expect((await db.query('SELECT count(*)::int AS count FROM product_categories WHERE "businessId"=$1', [fresh])).rows).toEqual([{ count: 10 }]);
  });
  it("cascades renames into product category values used by public filters", async () => {
    await db.query('UPDATE product_categories SET name=$1, "nameKey"=$2 WHERE "businessId"=$3 AND "nameKey"=$4', ["Coleccionables", "coleccionables", business, "figuras especiales"]);
    expect((await db.query('SELECT category FROM products WHERE id IN (1,2)')).rows).toEqual([{ category: "Coleccionables" }, { category: "Coleccionables" }]);
  });
  it("keeps existing products when a category is deactivated", async () => {
    await db.query('UPDATE product_categories SET "isActive"=false WHERE "businessId"=$1 AND name=$2', [business, "Coleccionables"]);
    expect((await db.query('SELECT category FROM products WHERE id=1')).rows).toEqual([{ category: "Coleccionables" }]);
  });
  it("rejects arbitrary and cross-business category assignments", async () => {
    for (const name of ["Inventada", "Exclusiva"]) {
      await expect(db.query('INSERT INTO products VALUES (99,$1,$2)', [business, name])).rejects.toThrow("foreign key");
    }
  });
  it("rejects duplicates and deletion of an assigned category", async () => {
    await expect(db.query('INSERT INTO product_categories ("businessId",name,"nameKey") VALUES ($1,$2,$3)', [business, "COLECCIONABLES", "coleccionables"])).rejects.toThrow("unique");
    await expect(db.query('DELETE FROM product_categories WHERE "businessId"=$1 AND name=$2', [business, "Coleccionables"])).rejects.toThrow("foreign key");
  });
  it("denies direct browser-role access", async () => {
    for (const role of ["anon", "authenticated"]) {
      await db.exec(`SET ROLE ${role}`);
      await expect(db.query("SELECT * FROM product_categories")).rejects.toThrow("permission denied");
      await db.exec("RESET ROLE");
    }
  });
  it("swaps category names in one transaction without moving products between category identities", async () => {
    await db.exec("BEGIN");
    try {
      const first = (await db.query<{ id: string }>('SELECT id FROM product_categories WHERE "businessId"=$1 AND name=$2', [business, "Coleccionables"])).rows[0]!.id;
      const second = (await db.query<{ id: string }>('SELECT id FROM product_categories WHERE "businessId"=$1 AND name=$2', [business, "General"])).rows[0]!.id;
      for (const [id, name] of [[first, "__temporary_first"], [second, "__temporary_second"], [first, "General"], [second, "Coleccionables"]]) {
        await db.query('UPDATE product_categories SET name=$1::text, "nameKey"=lower($1::text) WHERE id=$2', [name, id]);
      }
      expect((await db.query('SELECT id,category FROM products WHERE id IN (1,3) ORDER BY id')).rows).toEqual([{ id: 1, category: "General" }, { id: 3, category: "Coleccionables" }]);
    } finally { await db.exec("ROLLBACK"); }
    expect((await db.query('SELECT category FROM products WHERE id=1')).rows).toEqual([{ category: "Coleccionables" }]);
  });
});
