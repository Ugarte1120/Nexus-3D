import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { QuoteProgress, quoteProgress } from "./quote-progress";

const base = { status: "DRAFT" as const, issued: false, orderId: null, supersededAt: null, familyHasOrder: false };

describe("quote progress presentation", () => {
  it.each([
    [{}, "Borrador", "Generar PDF definitivo"],
    [{ issued: true }, "PDF emitido", "Compartir y confirmar el envío"],
    [{ status: "SENT" as const, issued: true }, "Enviada", "Registrar la respuesta del cliente"],
    [{ status: "ACCEPTED" as const, issued: true }, "Aceptada", "Crear pedido"],
    [{ status: "ACCEPTED" as const, issued: true, orderId: "order", familyHasOrder: true }, "Pedido", "Continuar con el pedido"],
  ])("highlights only the actual stage and next action for %j", (patch, current, title) => {
    const { steps, next } = quoteProgress({ ...base, ...patch });
    expect(steps.filter(step => step.state === "current").map(step => step.label)).toEqual([current]);
    expect(next.title).toBe(title);
  });
  it.each(["REJECTED", "EXPIRED"] as const)("does not imply acceptance or order creation for %s", status => {
    const { steps, next } = quoteProgress({ ...base, issued: true, status });
    expect(steps.filter(step => step.state === "current")).toHaveLength(0);
    expect(steps[3].state).toBe("pending"); expect(steps[4].state).toBe("pending");
    expect(next.description).toContain("cerrado");
  });
  it("stops superseded versions and does not infer an order from another version", () => {
    const replaced = quoteProgress({ ...base, issued: true, status: "SENT", supersededAt: "2026-11-13" });
    expect(replaced.next.title).toBe("Consultar la versión vigente");
    expect(replaced.steps.some(step => step.state === "current")).toBe(false);
    const family = quoteProgress({ ...base, issued: true, status: "ACCEPTED", familyHasOrder: true });
    expect(family.steps[4].state).toBe("pending");
    expect(family.next.description).toContain("Otra versión");
  });
  it("marks legacy PDF issuance as unrecorded, not complete or current", () => {
    const quote = { ...base, status: "SENT" as const };
    expect(quoteProgress(quote).steps[1].state).toBe("unrecorded");
    const html = renderToStaticMarkup(createElement(QuoteProgress, { quote }));
    expect(html).toContain("la emisión original no está registrada");
    expect(html).toContain("Sin PDF original archivado");
  });
  it("exposes an ordered accessible sequence with just one current step", () => {
    const html = renderToStaticMarkup(createElement(QuoteProgress, { quote: base }));
    expect(html).toContain('aria-label="Avance de la cotización"');
    expect(html).toContain("<ol");
    expect(html.match(/aria-current="step"/g)).toHaveLength(1);
    for (const label of ["Borrador", "PDF emitido", "Enviada", "Aceptada", "Pedido"]) expect(html).toContain(label);
  });
});
