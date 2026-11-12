import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PrinterStatusFormState } from "./actions";

const mocks = vi.hoisted(() => ({ state: {} as PrinterStatusFormState, pending: false }));
vi.mock("./actions", () => ({ updatePrinterStatus: vi.fn() }));
vi.mock("react", async importOriginal => ({ ...await importOriginal<typeof import("react")>(), useActionState: () => [mocks.state, vi.fn(), mocks.pending] }));
import { PrinterStatusForm } from "./printer-status-form";

const render = () => renderToStaticMarkup(createElement(PrinterStatusForm, { printerId: "printer", printerName: "Workshop printer", status: "MAINTENANCE" }));
beforeEach(() => { mocks.state = {}; mocks.pending = false; });

describe("printer status form feedback", () => {
  it("renders the persisted selection and associates its label with the printer", () => {
    const html = render();
    expect(html).toContain('name="printerId" value="printer"');
    expect(html).toContain('for="status-printer"');
    expect(html).toContain("Estado de Workshop printer");
    expect(html).toMatch(/<option value="MAINTENANCE" selected="">Mantenimiento<\/option>/);
  });
  it("shows confirmation of the saved state instead of silently resetting", () => {
    mocks.state = { status: "success", message: "Estado actualizado", printerStatus: "MAINTENANCE" };
    expect(render()).toContain('role="status"');
    expect(render()).toContain("Estado actualizado");
  });
  it("shows server errors inline", () => {
    mocks.state = { status: "error", message: "Intenta nuevamente" };
    expect(render()).toContain('role="alert"');
    expect(render()).toContain("Intenta nuevamente");
  });
  it("disables duplicate updates while pending", () => {
    mocks.pending = true;
    expect(render()).toContain('<fieldset disabled=""');
    expect(render()).toContain("Actualizando…");
  });
  it("does not show stale success feedback for another selection", () => {
    mocks.state = { status: "success", message: "Saved earlier", printerStatus: "AVAILABLE" };
    expect(render()).not.toContain("Saved earlier");
  });
});
