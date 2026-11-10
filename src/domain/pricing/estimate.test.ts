import { describe, expect, it } from "vitest";
import { calculatePrice } from "./calculate-price";
import { estimatePrice, type CalculatorData, type EstimateInput } from "./estimate";

const data: CalculatorData = {
  business: { currencyCode: "MXN", electricityRate: 3, laborHourlyCost: 60, defaultMarginPercent: 30 },
  materials: [
    { id: "filament", name: "PLA", unit: "KILOGRAM", unitCost: 400 },
    { id: "paint", name: "Paint", unit: "MILLILITER", unitCost: 2 },
  ],
  printers: [{ id: "printer", name: "Printer", machineHourlyCost: 20, powerWatts: 200 }],
};
const input: EstimateInput = {
  printerId: "printer", materials: [{ materialId: "filament", quantity: "100" }],
  machineMinutes: "60", laborMinutes: "15", additionalCost: "5",
  failureRatePercent: "10", commissionPercent: "5", marginPercent: "30",
};

describe("standalone price estimates", () => {
  it("uses the catalogue engine and converts grams to stored kilograms", () => {
    expect(estimatePrice(data, input)).toEqual({ status: "ready", breakdown: calculatePrice({
      materialCostCents: 4000, machineMinutes: 60, machineHourlyCostCents: 2000,
      powerWatts: 200, electricityRateCentsPerKwh: 300, laborMinutes: 15,
      laborHourlyCostCents: 6000, additionalCostCents: 500,
      failureRateBasisPoints: 1000, salesCommissionBasisPoints: 500, targetMarginBasisPoints: 3000,
    }) });
  });

  it("includes all materials without mutating inputs", () => {
    const original = structuredClone(data);
    const result = estimatePrice(data, { ...input, materials: [...input.materials, { materialId: "paint", quantity: "5" }] });
    expect(result.status).toBe("ready");
    if (result.status === "ready") expect(result.breakdown.materialCostCents).toBe(5000);
    expect(data).toEqual(original);
  });

  it("handles other material units without converting them to kilograms", () => {
    for (const unit of ["GRAM", "MILLILITER", "UNIT"] as const) {
      const result = estimatePrice({ ...data, materials: [{ ...data.materials[0], unit, unitCost: 2 }] }, input);
      expect(result.status).toBe("ready");
      if (result.status === "ready") expect(result.breakdown.materialCostCents).toBe(20000);
    }
  });

  it("waits for required quantities, time and workshop selections", () => {
    for (const patch of [{ machineMinutes: "" }, { printerId: "missing" }, { materials: [] }, { materials: [{ materialId: "filament", quantity: "" }] }]) {
      expect(estimatePrice(data, { ...input, ...patch }).status).toBe("incomplete");
    }
  });

  it("allows optional costs to be blank and zero margin", () => {
    expect(estimatePrice(data, { ...input, laborMinutes: "", additionalCost: "", failureRatePercent: "", commissionPercent: "", marginPercent: "0" }).status).toBe("ready");
  });

  it.each(["-1", "NaN", "Infinity"])("rejects invalid numeric input %s", value => {
    expect(estimatePrice(data, { ...input, additionalCost: value }).status).toBe("error");
    expect(estimatePrice(data, { ...input, materials: [{ materialId: "filament", quantity: value }] }).status).toBe("error");
  });

  it("rejects zero quantities and printing time", () => {
    expect(estimatePrice(data, { ...input, machineMinutes: "0" }).status).toBe("error");
    expect(estimatePrice(data, { ...input, materials: [{ materialId: "filament", quantity: "0" }] }).status).toBe("error");
  });

  it("rejects missing material references", () => {
    expect(estimatePrice(data, { ...input, materials: [{ materialId: "missing", quantity: "10" }] }).status).toBe("error");
  });

  it("validates commission plus margin after basis-point rounding", () => {
    expect(estimatePrice(data, { ...input, commissionPercent: "70", marginPercent: "30" }).status).toBe("error");
    expect(estimatePrice(data, { ...input, commissionPercent: "69.999", marginPercent: "30" }).status).toBe("error");
    expect(estimatePrice(data, { ...input, failureRatePercent: "100" }).status).toBe("error");
  });

  it("rejects oversized estimates before entering the pricing engine", () => {
    expect(estimatePrice(data, { ...input, machineMinutes: "1e100" }).status).toBe("error");
  });
});
