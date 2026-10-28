const BASIS_POINTS = 10_000;
const MINUTES_PER_HOUR = 60;
const WATTS_PER_KILOWATT = 1_000;

export type PricingInput = {
  materialCostCents: number;
  machineMinutes: number;
  machineHourlyCostCents: number;
  powerWatts: number;
  electricityRateCentsPerKwh: number;
  laborMinutes: number;
  laborHourlyCostCents: number;
  additionalCostCents: number;
  failureRateBasisPoints: number;
  salesCommissionBasisPoints: number;
  targetMarginBasisPoints: number;
};

export type PriceBreakdown = {
  materialCostCents: number;
  machineCostCents: number;
  electricityCostCents: number;
  laborCostCents: number;
  additionalCostCents: number;
  baseCostCents: number;
  failureReserveCents: number;
  productionCostCents: number;
  salesCommissionCents: number;
  profitCents: number;
  suggestedPriceCents: number;
};

function assertNonNegative(value: number, field: keyof PricingInput) {
  if (!Number.isFinite(value) || value < 0) {
    throw new RangeError(`${field} must be a non-negative finite number.`);
  }
}

function hourlyCost(minutes: number, hourlyCostCents: number) {
  return Math.round((minutes / MINUTES_PER_HOUR) * hourlyCostCents);
}

function percentageOf(value: number, basisPoints: number) {
  return Math.ceil((value * basisPoints) / BASIS_POINTS);
}

export function calculatePrice(input: PricingInput): PriceBreakdown {
  for (const [field, value] of Object.entries(input) as [
    keyof PricingInput,
    number,
  ][]) {
    assertNonNegative(value, field);
  }

  const rateTotal =
    input.salesCommissionBasisPoints + input.targetMarginBasisPoints;

  if (rateTotal >= BASIS_POINTS) {
    throw new RangeError(
      "Commission and target margin must add up to less than 100%.",
    );
  }

  const machineCostCents = hourlyCost(
    input.machineMinutes,
    input.machineHourlyCostCents,
  );
  const electricityCostCents = Math.round(
    (input.powerWatts / WATTS_PER_KILOWATT) *
      (input.machineMinutes / MINUTES_PER_HOUR) *
      input.electricityRateCentsPerKwh,
  );
  const laborCostCents = hourlyCost(
    input.laborMinutes,
    input.laborHourlyCostCents,
  );
  const baseCostCents =
    input.materialCostCents +
    machineCostCents +
    electricityCostCents +
    laborCostCents +
    input.additionalCostCents;
  const failureReserveCents = percentageOf(
    baseCostCents,
    input.failureRateBasisPoints,
  );
  const productionCostCents = baseCostCents + failureReserveCents;
  const availableBasisPoints = BASIS_POINTS - rateTotal;
  let suggestedPriceCents = Math.ceil(
    (productionCostCents * BASIS_POINTS) / availableBasisPoints,
  );
  let salesCommissionCents = percentageOf(
    suggestedPriceCents,
    input.salesCommissionBasisPoints,
  );
  let profitCents =
    suggestedPriceCents - productionCostCents - salesCommissionCents;

  while (
    profitCents * BASIS_POINTS <
    suggestedPriceCents * input.targetMarginBasisPoints
  ) {
    suggestedPriceCents += 1;
    salesCommissionCents = percentageOf(
      suggestedPriceCents,
      input.salesCommissionBasisPoints,
    );
    profitCents =
      suggestedPriceCents - productionCostCents - salesCommissionCents;
  }

  return {
    materialCostCents: input.materialCostCents,
    machineCostCents,
    electricityCostCents,
    laborCostCents,
    additionalCostCents: input.additionalCostCents,
    baseCostCents,
    failureReserveCents,
    productionCostCents,
    salesCommissionCents,
    profitCents,
    suggestedPriceCents,
  };
}
