import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { defaultCalculatorInput, serializeCalculatorDraft } from "@/domain/pricing/calculator-draft";

const mocks = vi.hoisted(() => ({ values: [] as unknown[], index: 0, effects: [] as (() => (() => void))[], product: vi.fn() }));
vi.mock("../product-form", () => ({ ProductForm: mocks.product }));
vi.mock("react", async original => ({
  ...await original<typeof import("react")>(),
  useState: (initial: unknown) => {
    const index = mocks.index++;
    if (!(index in mocks.values)) mocks.values[index] = initial;
    return [mocks.values[index], (value: unknown) => { mocks.values[index] = value; }];
  },
  useEffect: (effect: () => (() => void)) => { mocks.effects.push(effect); },
}));
import { CalculatedProductForm } from "./calculated-product-form";

const props = { business: { currencyCode: "MXN", electricityRate: 1, laborHourlyCost: 20, defaultMarginPercent: 30 }, materials: [{ id: "pla", name: "PLA", unit: "KILOGRAM" as const, unitCost: 400 }], printers: [{ id: "printer", name: "Printer", machineHourlyCost: 10, powerWatts: 100 }], categories: [{ name: "Figuras", isActive: true }] };
const storage = { getItem: vi.fn() };
function render() { mocks.index = 0; return renderToStaticMarkup(createElement(CalculatedProductForm, { ...props, storageKey: "account" })); }
beforeEach(() => {
  vi.resetAllMocks(); mocks.values = []; mocks.effects = []; mocks.product.mockReturnValue(null);
  vi.stubGlobal("sessionStorage", storage);
});
afterEach(() => vi.unstubAllGlobals());

describe("new product from calculation", () => {
  it("loads before mounting ProductForm so initial values are not lost", async () => {
    const input = { ...defaultCalculatorInput(props), machineMinutes: "60", materials: [{ materialId: "pla", quantity: "120" }] };
    storage.getItem.mockReturnValue(serializeCalculatorDraft(input, props));
    expect(render()).toContain("Recuperando");
    expect(mocks.product).not.toHaveBeenCalled();
    mocks.effects[0](); await Promise.resolve();
    expect(render()).toContain("Cálculo importado");
    expect(storage.getItem).toHaveBeenCalledWith("account:product");
    expect(mocks.product.mock.calls[0][0].initialValues).toMatchObject({ machineMinutes: 60, name: "", materials: [{ materialId: "pla", quantity: 0.12 }] });
  });
  it.each([null, "invalid json"])("allows a blank product if the transfer is missing or corrupt: %s", async raw => {
    storage.getItem.mockReturnValue(raw);
    render(); mocks.effects[0](); await Promise.resolve();
    expect(render()).toContain("No se pudo importar");
    expect(mocks.product.mock.calls[0][0].initialValues).toBeUndefined();
  });
  it("handles denied storage without blocking product creation", async () => {
    storage.getItem.mockImplementation(() => { throw new Error("blocked"); });
    render(); mocks.effects[0](); await Promise.resolve();
    expect(render()).toContain("volver a la calculadora");
    expect(mocks.product).toHaveBeenCalled();
  });
});
