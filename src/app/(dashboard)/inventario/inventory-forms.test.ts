import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { OperationState } from "@/domain/operations/status-actions";

const mocks = vi.hoisted(() => ({
  submit: vi.fn(), pending: false, state: {} as OperationState,
  values: null as Record<string, string> | null, setValues: vi.fn(),
  action: null as null | ((previous: OperationState, data: FormData) => Promise<OperationState>),
}));
vi.mock("./form-actions", () => ({ submitMaterial: mocks.submit, submitInventoryMovement: mocks.submit }));
vi.mock("react", async original => ({
  ...await original<typeof import("react")>(),
  useState: (initial: Record<string, string>) => [mocks.values ?? initial, mocks.setValues],
  useActionState: (action: typeof mocks.action) => { mocks.action = action; return [mocks.state, vi.fn(), mocks.pending]; },
}));
import { InventoryMovementForm, MaterialForm } from "./inventory-forms";

const materials = [{ id: "pla", name: "PLA blanco", unit: "GRAM" as const, stock: "250" }];
const renderMovement = () => renderToStaticMarkup(createElement(InventoryMovementForm, { currency: "MXN", materials }));
beforeEach(() => {
  vi.resetAllMocks(); mocks.pending = false; mocks.state = {}; mocks.values = null; mocks.action = null;
});

describe("inventory forms", () => {
  it.each(["CONSUMPTION", "WASTE", "RETURN", "ADJUSTMENT"])("does not request purchase cost for %s", type => {
    mocks.values = { materialId: "pla", type, quantity: "120", unitCost: "2", note: "Prueba" };
    const html = renderMovement();
    expect(html).not.toContain('name="unitCost"');
    expect(html).toContain("Cantidad (g)");
    expect(html).toContain("Existencia actual: 250 g");
    expect(html).toContain(["CONSUMPTION", "WASTE"].includes(type) ? "se descontará" : "se sumará");
  });
  it("requests purchase cost only for a purchase", () => {
    expect(renderMovement()).toMatch(/<input(?=[^>]*name="unitCost")(?=[^>]*required="")[^>]*>/);
  });
  it.each(["material", "movement"])("preserves %s inputs after errors and clears only after success", async kind => {
    mocks.values = { name: "PLA", category: "PLA", brand: "", color: "", technologyProfileId: "", unit: "GRAM", unitCost: "2", reorderPoint: "100", materialId: "pla", type: "CONSUMPTION", quantity: "120", note: "Prueba" };
    if (kind === "material") renderToStaticMarkup(createElement(MaterialForm, { currency: "MXN", technologies: [] }));
    else renderMovement();
    const feedback = { status: "error", message: "Revisa los datos" };
    mocks.submit.mockResolvedValueOnce(feedback);
    expect(await mocks.action!({}, new FormData())).toBe(feedback);
    expect(mocks.setValues).not.toHaveBeenCalled();
    mocks.submit.mockResolvedValueOnce({ status: "success", message: "Guardado" });
    await mocks.action!({}, new FormData());
    expect(mocks.setValues).toHaveBeenCalledOnce();
    expect(mocks.setValues).toHaveBeenCalledWith(expect.objectContaining({ unitCost: "" }));
  });
  it("locks inputs while pending and announces errors inline", () => {
    mocks.pending = true; mocks.state = { status: "error", message: "Sin existencias" };
    const html = renderMovement();
    expect(html).toContain('<fieldset disabled=""');
    expect(html).toContain('role="alert"');
    expect(html).toContain("Sin existencias");
  });
  it("labels material costs and thresholds with the selected unit", () => {
    mocks.values = { name: "", category: "", brand: "", color: "", technologyProfileId: "", unit: "KILOGRAM", unitCost: "", reorderPoint: "" };
    const html = renderToStaticMarkup(createElement(MaterialForm, { currency: "MXN", technologies: [] }));
    expect(html).toContain("Costo por kg (MXN)");
    expect(html).toContain("Avisar al llegar a (kg)");
  });
});
