import { createElement, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { defaultCalculatorInput, parseCalculatorDraft } from "@/domain/pricing/calculator-draft";
import type { CalculatorData, EstimateInput } from "@/domain/pricing/estimate";

const mocks = vi.hoisted(() => ({ push: vi.fn(), update: vi.fn(), clear: vi.fn(), error: vi.fn(), input: null as EstimateInput | null, ready: true }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: mocks.push }) }));
vi.mock("./use-calculator-draft", () => ({ useCalculatorDraft: () => ({ input: mocks.input, update: mocks.update, clear: mocks.clear, ready: mocks.ready, notice: "Cálculo guardado" }) }));
vi.mock("react", async original => ({ ...await original<typeof import("react")>(), useState: () => ["", mocks.error] }));
import { CalculatorForm } from "./calculator-form";

const data: CalculatorData = { business: { currencyCode: "MXN", electricityRate: 1, laborHourlyCost: 20, defaultMarginPercent: 30 }, materials: [{ id: "pla", name: "PLA", unit: "GRAM", unitCost: 1 }], printers: [{ id: "printer", name: "Printer", machineHourlyCost: 10, powerWatts: 100 }] };
const storage = { setItem: vi.fn() };
function buttons(node: ReactNode): ReactElement<{ children?: ReactNode; onClick: () => void }>[] {
  if (Array.isArray(node)) return node.flatMap(buttons);
  if (!node || typeof node !== "object" || !("props" in node)) return [];
  const element = node as ReactElement<{ children?: ReactNode; onClick: () => void }>;
  return [...(element.type === "button" ? [element] : []), ...buttons(element.props.children)];
}
function click(label: string) {
  buttons(CalculatorForm({ ...data, storageKey: "account" })).find(button => button.props.children === label)!.props.onClick();
}
beforeEach(() => {
  vi.resetAllMocks(); mocks.ready = true;
  mocks.input = { ...defaultCalculatorInput(data), machineMinutes: "60", materials: [{ materialId: "pla", quantity: "120" }] };
  vi.stubGlobal("sessionStorage", storage);
});
afterEach(() => vi.unstubAllGlobals());

describe("calculator product handoff", () => {
  it("transfers manual price and the hours preference without replacing the calculation", () => {
    mocks.input = { ...mocks.input!, machineTimeUnit: "hours", machineMinutes: "90", manualPrice: "149.50" };
    click("Crear producto con este cálculo");
    expect(parseCalculatorDraft(storage.setItem.mock.calls[0][1], data)).toMatchObject({ machineTimeUnit: "hours", machineMinutes: "90", manualPrice: "149.50" });
    const html = renderToStaticMarkup(createElement(CalculatorForm, { ...data, storageKey: "account" }));
    expect(html).toContain("puede no coincidir al 100 %");
    expect(html).toContain("Restablecer precio sugerido");
    expect(html).toContain("$149.50");
  });
  it("blocks transfer with an invalid manual price", () => {
    mocks.input!.manualPrice = "0";
    click("Crear producto con este cálculo");
    expect(storage.setItem).not.toHaveBeenCalled();
    expect(mocks.push).not.toHaveBeenCalled();
    expect(mocks.error).toHaveBeenCalledWith(expect.stringContaining("precio mayor que cero"));
  });
  it("stores the current snapshot before opening an unsaved product", () => {
    click("Crear producto con este cálculo");
    expect(storage.setItem).toHaveBeenCalledWith("account:product", expect.any(String));
    expect(parseCalculatorDraft(storage.setItem.mock.calls[0][1], data)).toEqual(mocks.input);
    expect(mocks.push).toHaveBeenCalledWith("/catalogo/nuevo?desde=calculadora");
    expect(storage.setItem.mock.invocationCallOrder[0]).toBeLessThan(mocks.push.mock.invocationCallOrder[0]);
  });
  it("does not navigate if browser storage fails", () => {
    storage.setItem.mockImplementation(() => { throw new Error("blocked"); });
    click("Crear producto con este cálculo");
    expect(mocks.push).not.toHaveBeenCalled();
    expect(mocks.error).toHaveBeenCalledWith(expect.stringContaining("No se pudo transferir"));
  });
  it("requires correcting fractional minutes rather than rounding", () => {
    mocks.input!.machineMinutes = "1.5";
    click("Crear producto con este cálculo");
    expect(storage.setItem).not.toHaveBeenCalled();
    expect(mocks.error).toHaveBeenCalledWith(expect.stringContaining("minutos enteros"));
  });
  it("disables transfer until restoration and a complete calculation", () => {
    mocks.ready = false;
    const html = renderToStaticMarkup(createElement(CalculatorForm, { ...data, storageKey: "account" }));
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>Crear producto con este cálculo/);
    expect(html).not.toContain("se pierde el cálculo");
  });
  it("clears the saved calculation through the explicit action", () => {
    const button = buttons(CalculatorForm({ ...data, storageKey: "account" })).find(item => Array.isArray(item.props.children) && item.props.children.includes("Limpiar cálculo"))!;
    button.props.onClick();
    expect(mocks.clear).toHaveBeenCalledOnce();
  });
});
