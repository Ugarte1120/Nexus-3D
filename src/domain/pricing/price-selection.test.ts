import { describe, expect, it } from "vitest";
import { isMachineTimeUnit, parseManualPrice, toMachineMinutes } from "./price-selection";

describe("print time units", () => {
  it("converts decimal hours and explicitly rounds to whole stored minutes", () => {
    expect(toMachineMinutes("1.5", "hours")).toBe("90");
    expect(toMachineMinutes("0.01", "hours")).toBe("1");
    expect(toMachineMinutes("1.01", "hours")).toBe("61");
    expect(toMachineMinutes("90", "minutes")).toBe("90");
    expect(toMachineMinutes("", "hours")).toBe("");
  });
  it("accepts only supported units", () => {
    expect(isMachineTimeUnit("hours")).toBe(true);
    expect(isMachineTimeUnit("minutes")).toBe(true);
    expect(isMachineTimeUnit("days")).toBe(false);
  });
});

describe("manual prices", () => {
  it("keeps blank prices automatic and converts valid prices to cents", () => {
    expect(parseManualPrice("")).toBeNull();
    expect(parseManualPrice("149.50")).toBe(14950);
    expect(parseManualPrice("9999999999.99")).toBe(999999999999);
  });
  it.each(["0", "-1", "1.234", "NaN", "Infinity", "1e2", "10000000000"])("rejects %s", value => {
    expect(() => parseManualPrice(value)).toThrow();
  });
});
