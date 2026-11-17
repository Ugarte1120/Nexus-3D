import { toStoredMaterialQuantity, type MaterialUnit } from "@/domain/catalog/material-quantity";
import { calculatePrice, type PriceBreakdown } from "./calculate-price";
import type { MachineTimeUnit } from "./price-selection";

export type CalculatorData = {
  business: { currencyCode: string; electricityRate: number; laborHourlyCost: number; defaultMarginPercent: number };
  materials: Array<{ id: string; name: string; unit: MaterialUnit; unitCost: number }>;
  printers: Array<{ id: string; name: string; machineHourlyCost: number; powerWatts: number }>;
};

export type EstimateInput = {
  printerId: string;
  materials: Array<{ materialId: string; quantity: string }>;
  machineMinutes: string;
  laborMinutes: string;
  additionalCost: string;
  failureRatePercent: string;
  commissionPercent: string;
  marginPercent: string;
  machineTimeUnit?: MachineTimeUnit;
  manualPrice?: string;
};

type EstimateResult =
  | { status: "ready"; breakdown: PriceBreakdown }
  | { status: "incomplete" | "error"; message: string };

export function estimatePrice(data: CalculatorData, input: EstimateInput): EstimateResult {
  const printer = data.printers.find(item => item.id === input.printerId);
  if (!printer || !input.materials.length || !input.machineMinutes.trim() || input.materials.some(row => !row.materialId || !row.quantity.trim())) {
    return { status: "incomplete", message: "Selecciona una impresora e indica los materiales, sus cantidades y el tiempo de impresión." };
  }
  const values = [input.machineMinutes, input.laborMinutes, input.additionalCost, input.failureRatePercent, input.commissionPercent, input.marginPercent];
  if (values.some(value => !Number.isFinite(Number(value)) || Number(value) < 0) || input.materials.some(row => !Number.isFinite(Number(row.quantity)) || Number(row.quantity) <= 0) || Number(input.machineMinutes) <= 0) {
    return { status: "error", message: "Usa valores válidos, sin negativos. Las cantidades y el tiempo de impresión deben ser mayores que cero." };
  }
  const failure = Number(input.failureRatePercent);
  const commission = Math.round(Number(input.commissionPercent) * 100);
  const margin = Math.round(Number(input.marginPercent) * 100);
  if (failure >= 100 || commission + margin >= 10_000) {
    return { status: "error", message: "La reserva por fallos debe ser menor al 100 %. La suma de comisión y margen también debe ser menor al 100 %." };
  }
  let materialCost = 0;
  for (const row of input.materials) {
    const material = data.materials.find(item => item.id === row.materialId);
    if (!material) return { status: "error", message: "Selecciona un material disponible en tu inventario." };
    materialCost += material.unitCost * toStoredMaterialQuantity(Number(row.quantity), material.unit);
  }
  const estimatedBaseCents = Math.round(materialCost * 100)
    + Math.round(Number(input.machineMinutes) / 60 * printer.machineHourlyCost * 100)
    + Math.round(printer.powerWatts / 1000 * Number(input.machineMinutes) / 60 * data.business.electricityRate * 100)
    + Math.round(Number(input.laborMinutes) / 60 * data.business.laborHourlyCost * 100)
    + Math.round(Number(input.additionalCost) * 100);
  const upperPriceBound = (estimatedBaseCents * (1 + failure / 100) + 10) * 10_000 / (10_000 - commission - margin);
  if (!Number.isFinite(upperPriceBound) || upperPriceBound > Number.MAX_SAFE_INTEGER / 100_000) {
    return { status: "error", message: "Los valores son demasiado grandes para calcular un precio con precisión. Reduce los tiempos, cantidades o costos." };
  }
  try {
    const breakdown = calculatePrice({
      materialCostCents: Math.round(materialCost * 100),
      machineMinutes: Number(input.machineMinutes),
      machineHourlyCostCents: Math.round(printer.machineHourlyCost * 100),
      powerWatts: printer.powerWatts,
      electricityRateCentsPerKwh: Math.round(data.business.electricityRate * 100),
      laborMinutes: Number(input.laborMinutes),
      laborHourlyCostCents: Math.round(data.business.laborHourlyCost * 100),
      additionalCostCents: Math.round(Number(input.additionalCost) * 100),
      failureRateBasisPoints: Math.round(failure * 100),
      salesCommissionBasisPoints: commission,
      targetMarginBasisPoints: margin,
    });
    if (Object.values(breakdown).some(value => !Number.isSafeInteger(value))) throw new RangeError("Unsafe estimate");
    return { status: "ready", breakdown };
  } catch {
    return { status: "error", message: "No se puede calcular con estos valores. Revisa las cantidades y los costos configurados en tu taller." };
  }
}
