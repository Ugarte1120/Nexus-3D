import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { defaultCalculatorInput, serializeCalculatorDraft } from "@/domain/pricing/calculator-draft";
import type { CalculatorData } from "@/domain/pricing/estimate";

const mocks = vi.hoisted(() => ({ values: [] as unknown[], index: 0, effects: [] as (() => (() => void))[] }));
vi.mock("react", async original => ({
  ...await original<typeof import("react")>(),
  useState: (initial: unknown) => {
    const index = mocks.index++;
    if (!(index in mocks.values)) mocks.values[index] = typeof initial === "function" ? initial() : initial;
    return [mocks.values[index], (value: unknown) => { mocks.values[index] = value; }];
  },
  useEffect: (effect: () => (() => void)) => { mocks.effects.push(effect); },
}));
import { useCalculatorDraft } from "./use-calculator-draft";

const data: CalculatorData = { business: { currencyCode: "MXN", electricityRate: 1, laborHourlyCost: 20, defaultMarginPercent: 30 }, materials: [{ id: "pla", name: "PLA", unit: "GRAM", unitCost: 1 }], printers: [{ id: "printer", name: "Printer", machineHourlyCost: 10, powerWatts: 100 }] };
const capture = vi.fn();
function Harness() { capture(useCalculatorDraft(data, "account-key")); return null; }
function render() { mocks.index = 0; renderToStaticMarkup(createElement(Harness)); return capture.mock.lastCall![0] as ReturnType<typeof useCalculatorDraft>; }
const local = { getItem: vi.fn(), setItem: vi.fn(), removeItem: vi.fn() };
const session = { removeItem: vi.fn() };
beforeEach(() => {
  vi.resetAllMocks(); mocks.values = []; mocks.effects = [];
  vi.stubGlobal("localStorage", local); vi.stubGlobal("sessionStorage", session);
});
afterEach(() => vi.unstubAllGlobals());

describe("calculator browser draft", () => {
  it("restores only after hydration and never overwrites the saved draft with defaults", async () => {
    const saved = { ...defaultCalculatorInput(data), machineMinutes: "120" };
    local.getItem.mockReturnValue(serializeCalculatorDraft(saved, data));
    let draft = render();
    expect(draft.ready).toBe(false);
    expect(local.getItem).not.toHaveBeenCalled();
    mocks.effects[0](); await Promise.resolve(); draft = render();
    expect(draft.ready).toBe(true);
    expect(draft.input).toEqual(saved);
    expect(local.setItem).not.toHaveBeenCalled();
  });
  it("saves the latest edit synchronously and restores it on return", async () => {
    render(); mocks.effects[0](); await Promise.resolve(); let draft = render();
    const updated = { ...draft.input, machineMinutes: "45" };
    draft.update(updated);
    expect(local.setItem).toHaveBeenCalledWith("account-key", serializeCalculatorDraft(updated, data));
    local.getItem.mockReturnValue(local.setItem.mock.calls[0][1]);
    mocks.values = []; mocks.effects = []; render(); mocks.effects[0](); await Promise.resolve(); draft = render();
    expect(draft.input.machineMinutes).toBe("45");
  });
  it("clears both saved calculation and pending product transfer explicitly", () => {
    let draft = render(); draft.clear();
    expect(local.removeItem).toHaveBeenCalledWith("account-key");
    expect(session.removeItem).toHaveBeenCalledWith("account-key:product");
    draft = render(); expect(draft.input.machineMinutes).toBe("");
  });
  it("keeps editing available and warns when storage is blocked", async () => {
    local.getItem.mockImplementation(() => { throw new Error("blocked"); });
    local.setItem.mockImplementation(() => { throw new Error("quota"); });
    render(); mocks.effects[0](); await Promise.resolve(); let draft = render();
    expect(draft.ready).toBe(true);
    expect(draft.notice).toContain("no permite guardar");
    draft.update({ ...draft.input, machineMinutes: "90" }); draft = render();
    expect(draft.input.machineMinutes).toBe("90");
    expect(draft.notice).toContain("No se pudo guardar");
  });
  it("ignores corrupt drafts without breaking the calculator", async () => {
    local.getItem.mockReturnValue("invalid json");
    render(); mocks.effects[0](); await Promise.resolve(); const draft = render();
    expect(draft.ready).toBe(true);
    expect(draft.notice).toContain("No se pudo recuperar");
    expect(draft.input).toEqual(defaultCalculatorInput(data));
  });
  it("cancels a pending restore when unmounted, including Strict Mode cleanup", async () => {
    render(); mocks.effects[0]()(); await Promise.resolve();
    expect(local.getItem).not.toHaveBeenCalled();
  });
});
