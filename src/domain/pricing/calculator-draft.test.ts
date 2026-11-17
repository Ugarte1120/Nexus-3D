import { describe, expect, it } from "vitest";
import { toDisplayedMaterialQuantity } from "@/domain/catalog/material-quantity";
import { calculatorProductValues, calculatorStorageKey, defaultCalculatorInput, parseCalculatorDraft, serializeCalculatorDraft } from "./calculator-draft";
import { estimatePrice, type CalculatorData, type EstimateInput } from "./estimate";

const data: CalculatorData = {
  business: { currencyCode: "MXN", electricityRate: 3, laborHourlyCost: 60, defaultMarginPercent: 30 },
  materials: [{ id: "pla", name: "PLA", unit: "KILOGRAM", unitCost: 400 }, { id: "paint", name: "Pintura", unit: "MILLILITER", unitCost: 2 }],
  printers: [{ id: "printer", name: "Impresora", machineHourlyCost: 20, powerWatts: 200 }],
};
const input: EstimateInput = { ...defaultCalculatorInput(data), materials: [{ materialId: "pla", quantity: "120" }, { materialId: "pla", quantity: "80" }, { materialId: "paint", quantity: "2" }], machineMinutes: "120", laborMinutes: "15", additionalCost: "1.50", failureRatePercent: "12.50", commissionPercent: "3.50", marginPercent: "35" };

describe("calculator continuity", () => {
  it("preserves the selected time unit and manual price through storage and product transfer", () => {
    const customized: EstimateInput = { ...input, machineMinutes: "90", machineTimeUnit: "hours", manualPrice: "149.50" };
    const restored = parseCalculatorDraft(serializeCalculatorDraft(customized, data), data)!;
    expect(restored).toEqual(customized);
    expect(calculatorProductValues(restored, data)).toMatchObject({ machineMinutes: 90, machineTimeUnit: "hours", manualPrice: "149.50" });
    expect(estimatePrice(data, customized)).toEqual(estimatePrice(data, { ...customized, manualPrice: "" }));
  });
  it.each(["0", "-1", "NaN", "1.234", "10000000000"])("rejects invalid manual product prices: %s", manualPrice => {
    expect(calculatorProductValues({ ...input, manualPrice }, data)).toBeNull();
  });
  it("scopes browser drafts to both business and account", () => {
    expect(calculatorStorageKey("shop", "one")).not.toBe(calculatorStorageKey("shop", "two"));
    expect(calculatorStorageKey("shop", "one")).not.toBe(calculatorStorageKey("other", "one"));
  });
  it("round-trips partial inputs without coercing blanks to zero", () => {
    const partial = defaultCalculatorInput(data);
    expect(parseCalculatorDraft(serializeCalculatorDraft(partial, data), data)).toEqual(partial);
    expect(parseCalculatorDraft(serializeCalculatorDraft(input, data), data)).toEqual(input);
  });
  it.each(["invalid json", "null", "{}", '{"version":99}', '{"version":1,"input":{},"units":{}}'])("rejects malformed or unsupported storage: %s", raw => {
    expect(parseCalculatorDraft(raw, data)).toBeNull();
  });
  it("rejects unavailable materials, printers and changed measurement units", () => {
    const raw = serializeCalculatorDraft(input, data);
    expect(parseCalculatorDraft(raw, { ...data, materials: [] })).toBeNull();
    expect(parseCalculatorDraft(raw, { ...data, printers: [] })).toBeNull();
    expect(parseCalculatorDraft(raw, { ...data, materials: data.materials.map(item => ({ ...item, unit: "GRAM" })) })).toBeNull();
  });
  it("merges duplicate materials and converts displayed grams to stored kg exactly once", () => {
    const product = calculatorProductValues(input, data)!;
    expect(product.materials).toEqual([{ materialId: "pla", quantity: 0.2 }, { materialId: "paint", quantity: 2 }]);
    expect(product).toMatchObject({ name: "", category: "", publicDescription: "", printerId: "printer", machineMinutes: 120, laborMinutes: 15, additionalCost: 1.5, failureRatePercent: 12.5, commissionPercent: 3.5, marginPercent: 35 });
    const restored = { ...input, materials: product.materials.map(row => ({ materialId: row.materialId, quantity: String(toDisplayedMaterialQuantity(row.quantity, data.materials.find(item => item.id === row.materialId)!.unit)) })) };
    expect(estimatePrice(data, restored)).toEqual(estimatePrice(data, input));
  });
  it.each([{ machineMinutes: "2.5" }, { laborMinutes: "0.5" }, { additionalCost: "1.555" }, { marginPercent: "35.555" }, { machineMinutes: "" }, { marginPercent: "100" }])("rejects unsupported product inputs without silently rounding: %j", patch => {
    expect(calculatorProductValues({ ...input, ...patch }, data)).toBeNull();
  });
  it("recalculates using current costs instead of storing a stale price", () => {
    const restored = parseCalculatorDraft(serializeCalculatorDraft(input, data), data)!;
    const updated = { ...data, materials: data.materials.map(item => ({ ...item, unitCost: item.unitCost * 2 })) };
    expect(estimatePrice(updated, restored)).not.toEqual(estimatePrice(data, input));
  });
});
