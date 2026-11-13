import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { filterOperations, OperationsInbox } from "./operations-inbox";

const rows = [
  { id: "1", status: "PRINTING", search: "Ana PED-123 Pieza Impresora 1", content: "Active job" },
  { id: "2", status: "COMPLETED", search: "Luis PED-456 Soporte", content: "Completed job" },
  { id: "3", status: "CANCELLED", search: "Ana PED-789 Soporte", content: "Cancelled job" },
];
const closed = ["COMPLETED", "CANCELLED"];

describe("operations inbox", () => {
  it("separates ongoing and final records and supports all records", () => {
    expect(filterOperations(rows, closed, "active", "", "").map(row => row.id)).toEqual(["1"]);
    expect(filterOperations(rows, closed, "closed", "", "").map(row => row.id)).toEqual(["2", "3"]);
    expect(filterOperations(rows, closed, "all", "", "")).toHaveLength(3);
  });
  it("combines normalized searches with status and tab filters", () => {
    expect(filterOperations(rows, closed, "all", " ANA ", "CANCELLED").map(row => row.id)).toEqual(["3"]);
    expect(filterOperations(rows, closed, "active", "impresora", "PRINTING")).toHaveLength(1);
    expect(filterOperations(rows, closed, "closed", "PED-123", "")).toHaveLength(0);
  });
  it("renders quotation-style tabs, search, counts and two-column cards", () => {
    const html = renderToStaticMarkup(createElement(OperationsInbox, { storageKey: "production-test", rows, closedStatuses: closed, labels: { PRINTING: "Imprimiendo", COMPLETED: "Completado", CANCELLED: "Cancelado" }, emptyMessage: "No jobs" }));
    expect(html).toContain("En curso · 1"); expect(html).toContain("Finalizados · 2");
    expect(html).toContain("lg:grid-cols-2"); expect(html).toContain("Active job");
    expect(html).not.toContain("auto-rows-fr");
    expect(html).toContain("items-start gap-3 lg:grid-cols-2 lg:items-stretch");
    expect(html).toContain('class="min-w-0 lg:h-full"');
    expect(html).not.toContain("Completed job");
  });
  it("limits the initial results and offers showing more", () => {
    const html = renderToStaticMarkup(createElement(OperationsInbox, { storageKey: "production-test", rows: Array.from({ length: 13 }, (_, index) => ({ id: String(index), status: "PRINTING", search: "", content: `Item ${index}` })), closedStatuses: closed, labels: {}, emptyMessage: "No jobs" }));
    expect(html).toContain("12 de 13 resultados"); expect(html).toContain("Mostrar más · 1 restantes"); expect(html).not.toContain("Item 12");
  });
});
