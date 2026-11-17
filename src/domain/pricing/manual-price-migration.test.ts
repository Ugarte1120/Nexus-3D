import { PGlite } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const db = new PGlite();
beforeAll(async () => {
  await db.exec(`CREATE TABLE products (id integer PRIMARY KEY, "machineMinutes" integer NOT NULL, "suggestedPrice" DECIMAL(12,2) NOT NULL);
    INSERT INTO products VALUES (1, 90, 100.50);`);
  await db.exec(await readFile(new URL("../../../prisma/migrations/20261117120000_manual_product_pricing/migration.sql", import.meta.url), "utf8"));
}, 30_000);
afterAll(async () => { await db.close(); });

describe("manual price migration", () => {
  it("preserves legacy prices and times with automatic pricing by default", async () => {
    expect((await db.query('SELECT * FROM products WHERE id=1')).rows).toEqual([
      { id: 1, machineMinutes: 90, suggestedPrice: "100.50", machineTimeUnit: "minutes", manualPrice: null },
    ]);
  });
  it("stores independent manual prices and rejects unsupported units and nonpositive prices", async () => {
    await db.exec(`INSERT INTO products VALUES (2, 90, 100.50, 'hours', 149.50)`);
    for (const values of ["3, 60, 10, 'days', NULL", "4, 60, 10, 'hours', 0", "5, 60, 10, 'minutes', -1"]) {
      await expect(db.exec(`INSERT INTO products VALUES (${values})`)).rejects.toThrow("check constraint");
    }
    expect((await db.query('SELECT "suggestedPrice", "manualPrice" FROM products WHERE id=2')).rows).toEqual([{ suggestedPrice: "100.50", manualPrice: "149.50" }]);
  });
});
