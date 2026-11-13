import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { FormField } from "./form-field";
import { RecordBrowser } from "./record-browser";
import { CalculatorForm } from "../calculadora/calculator-form";
import { vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

describe("mobile task presentation", () => {
  it("keeps a permanent label associated with each form control", () => {
    const html = renderToStaticMarkup(createElement(FormField, { label: "Cantidad" }, createElement("input", { name: "quantity", type: "number" })));
    expect(html).toMatch(/<label[^>]*><span[^>]*>Cantidad<\/span><input/);
  });

  it("exposes accessible list discovery and initial record content", () => {
    const html = renderToStaticMarkup(createElement(RecordBrowser, {
      records: [{ id: "one", status: "READY", search: "Cliente lunar", content: createElement("article", null, "Cliente lunar") }],
      statuses: { READY: "Listo" }, emptyMessage: "Sin pedidos",
    }));
    expect(html).toContain("Buscar registros");
    expect(html).toContain("Filtrar por estado");
    expect(html).toContain("1 de 1 registros");
    expect(html).toContain("Cliente lunar");
  });

  it("explains empty records rather than rendering an empty list", () => {
    const html = renderToStaticMarkup(createElement(RecordBrowser, { records: [], statuses: {}, emptyMessage: "Crea tu primer pedido" }));
    expect(html).toContain("Crea tu primer pedido");
  });

  it("places the mobile price summary before the long calculator form", () => {
    const html = renderToStaticMarkup(createElement(CalculatorForm, {
      storageKey: "test-calculator",
      business: { currencyCode: "MXN", electricityRate: 3, laborHourlyCost: 60, defaultMarginPercent: 30 },
      materials: [{ id: "pla", name: "PLA", unit: "GRAM", unitCost: 0.4 }],
      printers: [{ id: "printer", name: "Impresora", machineHourlyCost: 20, powerWatts: 200 }],
    }));
    expect(html.indexOf("Precio sugerido por unidad")).toBeLessThan(html.indexOf("<form"));
    expect(html).toContain('href="#resultado-calculo"');
    expect(html).toContain('id="resultado-calculo"');
    expect(html).toContain("Ajustes avanzados de costo");
    expect(html).toContain('inputMode="decimal"');
  });
});
