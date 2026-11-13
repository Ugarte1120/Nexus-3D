import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { OperationState } from "@/domain/operations/status-actions";
import { productionStatusActions } from "@/domain/operations/status-actions";

const mocks = vi.hoisted(() => ({ state: {} as OperationState, pending: false }));
vi.mock("./operation-status-action", () => ({ submitOperationStatus: vi.fn() }));
vi.mock("react", async original => ({ ...await original<typeof import("react")>(), useActionState: () => [mocks.state, vi.fn(), mocks.pending] }));
import { OperationActions } from "./operation-actions";

const render = (detail = false) => renderToStaticMarkup(createElement(OperationActions, { kind: "production", id: "job", reference: "JOB-01", actions: productionStatusActions("PRINTING", "IN_PRODUCTION"), detail }));
beforeEach(() => { mocks.state = {}; mocks.pending = false; });

describe("direct operation actions", () => {
  it.each([false, true])("shows a start icon on printing actions with detail=%s", detail => {
    const html = renderToStaticMarkup(createElement(OperationActions, { kind: "production", id: "job", reference: "JOB-01", actions: productionStatusActions("QUEUED", "IN_PRODUCTION"), detail }));
    expect(html).toMatch(/<button\b[^>]*value="PRINTING"[^>]*><svg\b[^>]*width="16"[^>]*class="lucide lucide-play shrink-0"[^>]*aria-hidden="true"[\s\S]*?<\/svg>Iniciar impresión<\/button>/);
    expect(html).toContain("items-center justify-center gap-2");
  });
  it("uses explicit submit buttons rather than status selects", () => {
    const html = render();
    expect(html).toContain('name="jobId" value="job"');
    expect(html).toMatch(/<button\b(?=[^>]*name="status")(?=[^>]*value="PAUSED")[^>]*>/);
    expect(html).toMatch(/<button\b(?=[^>]*name="status")(?=[^>]*value="COMPLETED")(?=[^>]*aria-haspopup="dialog")[^>]*>/);
    expect(html).not.toContain("<select"); expect(html).not.toContain("Cancelar trabajo");
  });
  it("exposes dangerous actions only in detail", () => {
    expect(render(true)).toContain("Cancelar trabajo"); expect(render(true)).toContain("Registrar fallo");
  });
  it("keeps direct actions above the stretched card link", () => {
    expect(render()).toMatch(/<button\b[^>]*class="relative z-20 /);
    expect(render()).toContain("min-h-11 rounded-xl");
    expect(render()).not.toContain("flex min-h-11");
  });
  it("does not render an empty action form on cards without available actions", () => {
    const html = renderToStaticMarkup(createElement(OperationActions, { kind: "production", id: "job", reference: "JOB-01", actions: [] }));
    expect(html).toBe("");
  });
  it("places scheduling in the same action row and locks its link while updating", () => {
    const props = { kind: "order" as const, id: "order", reference: "PED-01", actions: [], linkAction: { href: "/produccion?pedido=order#programar-trabajo", label: "Programar producción" } };
    const html = renderToStaticMarkup(createElement(OperationActions, props));
    expect(html).toMatch(/<fieldset\b[^>]*>[\s\S]*?<a\b[^>]*class="relative z-20 [^"]*"[^>]*>[\s\S]*?Programar producción[\s\S]*?<\/fieldset>/);
    mocks.pending = true;
    const pending = renderToStaticMarkup(createElement(OperationActions, props));
    expect(pending).toMatch(/<a\b[^>]*aria-disabled="true"[^>]*tabindex="-1"/);
  });
  it.each(["delivery", "schedule"])("keeps consistent sizing with distinct color and icon for the %s card action", variant => {
    const html = renderToStaticMarkup(createElement(OperationActions, {
      kind: "order", id: "order", reference: "PED-01",
      actions: variant === "delivery" ? [{ status: "COMPLETED", label: "Registrar entrega" }] : [],
      linkAction: variant === "schedule" ? { href: "/produccion?pedido=order", label: "Programar producción" } : undefined,
    }));
    expect(html).toMatch(/<(?:button|a)\b[^>]*class="(?=[^"]*\bmin-h-11\b)(?=[^"]*\bw-full\b)[^"]*"/);
    expect(html).toContain(variant === "delivery" ? "bg-emerald-700 text-white hover:bg-emerald-800" : "bg-brand-950 text-white hover:bg-brand-800");
    expect(html).toContain(variant === "delivery" ? "lucide-package-check" : "lucide-layers");
    expect(html).not.toContain("lucide-box");
  });
  it("also uses green for delivery in the order detail, without recoloring production completion", () => {
    const html = renderToStaticMarkup(createElement(OperationActions, { kind: "order", id: "order", reference: "PED-01", detail: true, actions: [{ status: "COMPLETED", label: "Registrar entrega" }] }));
    expect(html).toContain("bg-emerald-700 text-white hover:bg-emerald-800");
    expect(render(true)).not.toContain("bg-emerald-700");
  });
  it("locks every status action while pending", () => {
    mocks.pending = true;
    expect(render()).toContain('<fieldset disabled=""'); expect(render()).toContain("Actualizando…");
  });
  it("announces success and actionable errors", () => {
    mocks.state = { status: "success", message: "Estado actualizado correctamente." };
    expect(render()).toContain('role="status"'); expect(render()).toContain(mocks.state.message);
    expect(render()).toContain("fixed"); expect(render()).toContain("Cerrar notificación");
    mocks.state = { status: "error", message: "No hay material suficiente" };
    expect(render()).toContain('role="alert"'); expect(render()).toContain(mocks.state.message);
  });
});
