import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ query: vi.fn() }));
vi.mock("./client", () => ({ getPrisma: () => ({ $queryRaw: mocks.query }) }));

import { getInventoryLevels } from "./inventory-levels";

const db = new PGlite();
const business = "00000000-0000-4000-8000-000000000001";

beforeAll(async () => {
  await db.exec(`
    CREATE TABLE materials (id text PRIMARY KEY, "businessId" uuid, "isActive" boolean, "reorderPoint" numeric);
    CREATE TABLE inventory_movements ("materialId" text, "quantityDelta" numeric);
    INSERT INTO materials VALUES
      ('history', '${business}', true, 2), ('empty', '${business}', true, 0),
      ('boundary', '${business}', true, 0.3), ('negative', '${business}', true, 0),
      ('inactive', '${business}', false, 10),
      ('other', '00000000-0000-4000-8000-000000000002', true, 10);
    INSERT INTO inventory_movements VALUES
      ('history',100), ('history',-1), ('history',-1), ('history',-1), ('history',-1), ('history',-1),
      ('boundary',0.1), ('boundary',0.2), ('negative',-1);
  `);
  mocks.query.mockImplementation(async (parts: TemplateStringsArray, ...values: unknown[]) => {
    const sql = parts.reduce((text, part, index) => text + (index ? `$${index}` : "") + part, "");
    return (await db.query(sql, values)).rows;
  });
}, 30_000);
afterAll(async () => { await db.close(); });

describe("inventory levels using PostgreSQL aggregation", () => {
  it("uses all movements and includes exact thresholds, empty and negative stock", async () => {
    const levels = new Map((await getInventoryLevels(business)).map(level => [level.id, level]));
    expect(levels.get("history")).toEqual({ id: "history", stock: "95", low: false });
    expect(levels.get("boundary")?.low).toBe(true);
    expect(levels.get("empty")).toEqual({ id: "empty", stock: "0", low: true });
    expect(levels.get("negative")?.low).toBe(true);
    expect(levels.size).toBe(4);
    expect(levels.has("other")).toBe(false);
    expect(levels.has("inactive")).toBe(false);
  });
});
