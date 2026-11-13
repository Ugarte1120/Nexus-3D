import { describe, expect, it } from "vitest";
import { financeFilters, historyHref } from "./finance-history";

describe("finance history filters", () => {
  it("defaults to all history and first pages", () => {
    expect(financeFilters({}, "America/Mexico_City")).toMatchObject({ dates: undefined, paymentsPage: 1, expensesPage: 1, error: undefined });
  });
  it("includes the whole final day in the business timezone", () => {
    const { dates } = financeFilters({ from: "2026-11-01", to: "2026-11-13" }, "America/Mexico_City");
    expect(dates?.gte?.toISOString()).toBe("2026-11-01T06:00:00.000Z");
    expect(dates?.lt?.toISOString()).toBe("2026-11-14T06:00:00.000Z");
  });
  it.each([
    ["2026-03-08", "2026-03-08T05:00:00.000Z", "2026-03-09T04:00:00.000Z"],
    ["2026-11-01", "2026-11-01T04:00:00.000Z", "2026-11-02T05:00:00.000Z"],
  ])("handles DST on %s without assuming 24-hour days", (day, start, end) => {
    const { dates } = financeFilters({ from: day, to: day }, "America/New_York");
    expect(dates?.gte?.toISOString()).toBe(start);
    expect(dates?.lt?.toISOString()).toBe(end);
  });
  it("handles a missing local midnight", () => {
    const { dates } = financeFilters({ from: "2018-11-04", to: "2018-11-04" }, "America/Sao_Paulo");
    expect(dates?.gte?.toISOString()).toBe("2018-11-04T03:00:00.000Z");
    expect(dates?.lt?.toISOString()).toBe("2018-11-05T02:00:00.000Z");
  });
  it.each([{ from: "2026-02-30" }, { to: "wrong" }, { from: "2026-11-14", to: "2026-11-13" }, { from: ["2026-01-01", "2026-01-02"] }])("rejects invalid or ambiguous date ranges: %j", query => {
    expect(financeFilters(query, "UTC")).toMatchObject({ error: expect.any(String), dates: undefined });
  });
  it("supports open-ended ranges and leap days", () => {
    expect(financeFilters({ from: "2024-02-29" }, "UTC").dates).toEqual({ gte: new Date("2024-02-29T00:00:00Z") });
    expect(financeFilters({ to: "2024-02-29" }, "UTC").dates).toEqual({ lt: new Date("2024-03-01T00:00:00Z") });
  });
  it("keeps the upper supported calendar year inclusive", () => {
    expect(financeFilters({ to: "9999-12-31" }, "UTC").dates?.lt?.toISOString()).toBe("+010000-01-01T00:00:00.000Z");
  });
  it.each(["0", "-1", "1.5", "Infinity", "1e3", "999999999999999999999"]) ("normalizes invalid page %s", page => {
    expect(financeFilters({ paymentsPage: page, expensesPage: page }, "UTC")).toMatchObject({ paymentsPage: 1, expensesPage: 1 });
  });
  it("preserves the period and other history page in navigation", () => {
    expect(historyHref({ from: "2026-01-01", to: "2026-12-31" }, 2, 3, "cobros")).toBe("/finanzas?from=2026-01-01&to=2026-12-31&paymentsPage=2&expensesPage=3#cobros");
  });
});
