import { describe, expect, it } from "vitest";
import { productFormGuidance } from "./product-form-guidance";

const complete = {
  name: "Figura", category: "Decoración", categoryNames: ["Decoración"],
  rows: [{ materialId: "pla", quantity: 10 }], materialIds: ["pla"], printerId: "printer", printerIds: ["printer"],
  machineMinutes: 60, laborMinutes: 0, additionalCost: 0, failureRate: 0, commission: 0, margin: 30,
};

describe("product editor capture guidance", () => {
  it("recognizes captured zero values without requiring optional public copy or photographs", () => {
    expect(productFormGuidance(complete)).toMatchObject({ captured: 3, next: undefined, priceReady: true });
  });
  it("directs the user to the earliest incomplete section", () => {
    const guide = productFormGuidance({ ...complete, name: " ", category: "", machineMinutes: "", additionalCost: "" });
    expect(guide.next).toMatchObject({ id: "informacion-producto", missing: ["Nombre del producto", "Categoría"] });
    expect(guide.captured).toBe(0);
  });
  it("accepts the assigned inactive category when it remains an allowed option", () => {
    expect(productFormGuidance({ ...complete, category: "Retirada", categoryNames: ["Retirada"] }).sections[0].missing).toEqual([]);
  });
  it.each(["", -1, 0.5, Number.NaN, Number.POSITIVE_INFINITY] as const)("rejects missing or invalid machine minutes %s", machineMinutes => {
    const guide = productFormGuidance({ ...complete, machineMinutes });
    expect(guide.next?.id).toBe("fabricacion-producto");
    expect(guide.priceReady).toBe(false);
    expect(guide.priceHelp).not.toContain("comisión y margen");
  });
  it.each(["", 0, -1, 0.0001, Number.NaN] as const)("does not show a finished price with invalid material quantity %s", quantity => {
    expect(productFormGuidance({ ...complete, rows: [{ materialId: "pla", quantity }] }).priceReady).toBe(false);
  });
  it("flags duplicate and unavailable material rows", () => {
    expect(productFormGuidance({ ...complete, rows: [complete.rows[0], complete.rows[0]] }).sections[1].missing).toContain("Usa una sola fila por material");
    expect(productFormGuidance({ ...complete, materialIds: [] }).sections[1].missing).toContain("Materiales y cantidades por unidad");
    expect(productFormGuidance({ ...complete, rows: [] }).priceReady).toBe(false);
  });
  it("explains missing printer and costs without falsely blaming margin", () => {
    expect(productFormGuidance({ ...complete, printerIds: [] }).priceHelp).toContain("impresora");
    expect(productFormGuidance({ ...complete, additionalCost: "" }).priceHelp).toContain("Puedes indicar 0");
  });
  it("uses the same basis-point rounding as the existing calculator for combined percentages", () => {
    expect(productFormGuidance({ ...complete, commission: 40, margin: 60 }).priceHelp).toContain("menor a 100%");
    expect(productFormGuidance({ ...complete, commission: 40, margin: 59.99 }).priceReady).toBe(true);
    expect(productFormGuidance({ ...complete, commission: 40, margin: 59.999 }).priceReady).toBe(false);
  });
  it.each(["failureRate", "commission", "margin"] as const)("preserves existing 99.99 field limit for %s", field => {
    expect(productFormGuidance({ ...complete, margin: 0, [field]: 99.99 }).priceReady).toBe(true);
    expect(productFormGuidance({ ...complete, [field]: 100 }).priceReady).toBe(false);
  });
});
