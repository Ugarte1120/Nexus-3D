import { toStoredMaterialQuantity } from "@/domain/catalog/material-quantity";
import { estimatePrice, type CalculatorData, type EstimateInput } from "./estimate";
import { isMachineTimeUnit, parseManualPrice } from "./price-selection";

const fields = ["printerId", "machineMinutes", "laborMinutes", "additionalCost", "failureRatePercent", "commissionPercent", "marginPercent"] as const;

export function calculatorStorageKey(businessId: string, userId: string) {
  return `nexus:calculator:v1:${businessId}:${userId}`;
}

export function defaultCalculatorInput(data: CalculatorData): EstimateInput {
  return { printerId: data.printers[0]?.id ?? "", materials: [{ materialId: data.materials[0]?.id ?? "", quantity: "" }], machineMinutes: "", laborMinutes: "0", additionalCost: "0", failureRatePercent: "10", commissionPercent: "0", marginPercent: String(data.business.defaultMarginPercent) };
}

export function serializeCalculatorDraft(input: EstimateInput, data: CalculatorData) {
  return JSON.stringify({ version: 1, input, units: Object.fromEntries(data.materials.map(item => [item.id, item.unit])) });
}

export function parseCalculatorDraft(raw: string, data: CalculatorData): EstimateInput | null {
  try {
    const draft = JSON.parse(raw);
    if (draft?.version !== 1 || !draft.input || !draft.units) return null;
    const input = draft.input;
    if (input.machineTimeUnit !== undefined && !isMachineTimeUnit(input.machineTimeUnit)) return null;
    if (input.manualPrice !== undefined && (typeof input.manualPrice !== "string" || input.manualPrice.length > 100)) return null;
    if (fields.some(field => typeof input[field] !== "string" || input[field].length > 100)) return null;
    if (!data.printers.some(item => item.id === input.printerId)) return null;
    if (!Array.isArray(input.materials) || !input.materials.length || input.materials.length > 100) return null;
    const materials: EstimateInput["materials"] = [];
    for (const row of input.materials) {
      if (!row || typeof row.materialId !== "string" || typeof row.quantity !== "string" || row.quantity.length > 100) return null;
      const material = data.materials.find(item => item.id === row.materialId);
      if (!material || draft.units[row.materialId] !== material.unit) return null;
      materials.push({ materialId: row.materialId, quantity: row.quantity });
    }
    return { ...Object.fromEntries(fields.map(field => [field, input[field]])) as Omit<EstimateInput, "materials">, materials,
      ...(input.machineTimeUnit !== undefined ? { machineTimeUnit: input.machineTimeUnit } : {}),
      ...(input.manualPrice !== undefined ? { manualPrice: input.manualPrice } : {}),
    };
  } catch { return null; }
}

export function calculatorProductValues(input: EstimateInput, data: CalculatorData) {
  try { parseManualPrice(input.manualPrice ?? ""); } catch { return null; }
  if (estimatePrice(data, input).status !== "ready") return null;
  if (![input.machineMinutes, input.laborMinutes].every(value => Number.isSafeInteger(Number(value)))) return null;
  const fitsStep = (value: string, scale: number) => Math.abs(Number(value) * scale - Math.round(Number(value) * scale)) < 0.0000001;
  if ([input.additionalCost, input.failureRatePercent, input.commissionPercent, input.marginPercent].some(value => !fitsStep(value, 100))) return null;
  if (input.materials.some(row => Number(row.quantity) < 0.001 || !fitsStep(row.quantity, 1000))) return null;
  const quantities = new Map<string, number>();
  for (const row of input.materials) quantities.set(row.materialId, (quantities.get(row.materialId) ?? 0) + Number(row.quantity));
  return {
    name: "", category: "", description: "", publicDescription: "", printerId: input.printerId,
    machineMinutes: Number(input.machineMinutes), laborMinutes: Number(input.laborMinutes),
    machineTimeUnit: input.machineTimeUnit ?? "minutes", manualPrice: input.manualPrice ?? "",
    additionalCost: Number(input.additionalCost), failureRatePercent: Number(input.failureRatePercent),
    commissionPercent: Number(input.commissionPercent), marginPercent: Number(input.marginPercent),
    materials: [...quantities].map(([materialId, quantity]) => ({ materialId, quantity: toStoredMaterialQuantity(quantity, data.materials.find(item => item.id === materialId)!.unit) })),
  };
}
