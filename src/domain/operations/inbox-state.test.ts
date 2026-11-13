import { describe, expect, it } from "vitest";
import { initialOperationsState, operationsInboxKey, restoreOperationsState, serializeOperationsState } from "./inbox-state";

const labels = { PRINTING: "Imprimiendo", COMPLETED: "Completado" };
const closed = ["COMPLETED"];
const saved = { tab: "all" as const, query: "Ana PED-123", status: "PRINTING", limit: 36, scrollY: 1240 };
const restore = (value: unknown) => restoreOperationsState(JSON.stringify(value), "active", labels, closed);

describe("operations inbox browser state", () => {
  it("isolates modules, businesses and users", () => {
    expect(new Set([
      operationsInboxKey("orders", "business", "user"), operationsInboxKey("production", "business", "user"),
      operationsInboxKey("orders", "other", "user"), operationsInboxKey("orders", "business", "other"),
      operationsInboxKey("orders", "a:b", "c"), operationsInboxKey("orders", "a", "b:c"),
    ]).size).toBe(6);
  });
  it("round-trips filters, expanded batches and scroll", () => {
    expect(restoreOperationsState(serializeOperationsState(saved), "closed", labels, closed)).toEqual(saved);
  });
  it.each([null, "broken json", "[]", "42", '{"version":2}', '{"version":1,"tab":"unknown"}']) ("falls back safely for invalid storage %s", raw => {
    expect(restoreOperationsState(raw, "closed", labels, closed)).toEqual(initialOperationsState("closed"));
  });
  it.each([
    ["active", "COMPLETED"], ["closed", "PRINTING"], ["all", "DELETED"], ["all", "toString"],
  ])("clears incompatible or unknown status %s/%s without discarding the search", (tab, status) => {
    expect(restore({ version: 1, ...saved, tab, status })).toMatchObject({ tab, status: "", query: saved.query });
  });
  it("keeps a valid closed selection even if no current rows match", () => {
    expect(restore({ version: 1, ...saved, tab: "closed", status: "COMPLETED" })).toMatchObject({ tab: "closed", status: "COMPLETED" });
  });
  it.each([0, -12, 13, 12.5, "24", null, 1e30])("rejects invalid batch limit %s", limit => {
    expect(restore({ version: 1, ...saved, limit }).limit).toBe(12);
  });
  it.each([-1, "120", null])("rejects invalid scroll position %s", scrollY => {
    expect(restore({ version: 1, ...saved, scrollY }).scrollY).toBe(0);
  });
  it("does not persist row data or server objects", () => {
    expect(JSON.parse(serializeOperationsState(saved))).toEqual({ version: 1, ...saved });
  });
});
