import { describe, expect, it } from "vitest";
import { calculatePrice, type PricingInput } from "./calculate-price";

const completeExample: PricingInput = {
  materialCostCents: 1_000,
  machineMinutes: 120,
  machineHourlyCostCents: 500,
  powerWatts: 200,
  electricityRateCentsPerKwh: 300,
  laborMinutes: 30,
  laborHourlyCostCents: 1_200,
  additionalCostCents: 280,
  failureRateBasisPoints: 1_000,
  salesCommissionBasisPoints: 500,
  targetMarginBasisPoints: 3_000,
};

describe("calculatePrice", () => {
  it("includes production costs, failure reserve, commission, and margin", () => {
    const result = calculatePrice(completeExample);

    expect(result).toMatchObject({
      materialCostCents: 1_000,
      machineCostCents: 1_000,
      electricityCostCents: 120,
      laborCostCents: 600,
      additionalCostCents: 280,
      baseCostCents: 3_000,
      failureReserveCents: 300,
      productionCostCents: 3_300,
      salesCommissionCents: 254,
      profitCents: 1_524,
      suggestedPriceCents: 5_078,
    });
  });

  it("returns zero when every cost and rate is zero", () => {
    const result = calculatePrice(
      Object.fromEntries(
        Object.keys(completeExample).map((field) => [field, 0]),
      ) as unknown as PricingInput,
    );

    expect(result.suggestedPriceCents).toBe(0);
    expect(result.productionCostCents).toBe(0);
    expect(result.profitCents).toBe(0);
  });

  it("guarantees at least the requested margin after commission", () => {
    const result = calculatePrice(completeExample);

    expect(result.profitCents * 10_000).toBeGreaterThanOrEqual(
      result.suggestedPriceCents * completeExample.targetMarginBasisPoints,
    );
  });

  it("rejects impossible margin and commission combinations", () => {
    expect(() =>
      calculatePrice({
        ...completeExample,
        salesCommissionBasisPoints: 2_000,
        targetMarginBasisPoints: 8_000,
      }),
    ).toThrow(/less than 100%/);
  });

  it("rejects negative inputs", () => {
    expect(() =>
      calculatePrice({ ...completeExample, materialCostCents: -1 }),
    ).toThrow(/materialCostCents/);
  });
});
