import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { OperationState } from "@/domain/operations/status-actions";

const mocks = vi.hoisted(() => ({ dismissed: null as OperationState | null, dismiss: vi.fn(), effects: [] as (() => (() => void) | undefined)[] }));
vi.mock("react", async original => ({
  ...await original<typeof import("react")>(),
  useState: () => [mocks.dismissed, mocks.dismiss],
  useEffect: (effect: () => (() => void) | undefined) => { mocks.effects.push(effect); },
}));
import { ActionToast } from "./action-toast";

beforeEach(() => {
  mocks.dismissed = null; mocks.dismiss.mockReset(); mocks.effects = [];
  vi.useFakeTimers();
  vi.stubGlobal("window", { setTimeout, clearTimeout });
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

describe("action toast", () => {
  it.each(["success", "error"] as const)("announces %s in a floating dismissible notification", status => {
    const html = renderToStaticMarkup(createElement(ActionToast, { feedback: { status, message: "Resultado" } }));
    expect(html).toContain(`role="${status === "error" ? "alert" : "status"}"`);
    expect(html).toContain("fixed");
    expect(html).toContain("top-[calc(5rem+env(safe-area-inset-top))]");
    expect(html).toContain("lg:top-6");
    expect(html).not.toContain("bottom-");
    expect(html).toContain("Cerrar notificación");
    expect(html).toContain("Resultado");
    expect(html).toContain("text-white");
    expect(html).toContain(status === "error" ? "bg-[#991b1b]" : "bg-[#065f46]");
    expect(html).toContain(status === "error" ? "lucide-circle-alert" : "lucide-circle-check");
    expect(html).toContain(status === "error" ? "No se pudo completar" : "Operación completada");
    expect(html).not.toContain("bg-surface");
  });
  it.each(["success", "error"] as const)("dismisses %s after its timeout and cleans up the timer", status => {
    const feedback = { status, message: "Resultado" };
    renderToStaticMarkup(createElement(ActionToast, { feedback }));
    const cleanup = mocks.effects[0]();
    vi.advanceTimersByTime(status === "error" ? 8000 : 5000);
    expect(mocks.dismiss).toHaveBeenCalledWith(feedback);
    cleanup?.();
    expect(vi.getTimerCount()).toBe(0);
  });
  it("shows a new response even when its message matches the dismissed response", () => {
    mocks.dismissed = { status: "success", message: "Resultado" };
    expect(renderToStaticMarkup(createElement(ActionToast, { feedback: mocks.dismissed }))).not.toContain('role="status"');
    expect(renderToStaticMarkup(createElement(ActionToast, { feedback: { ...mocks.dismissed } }))).toContain('role="status"');
  });
  it("cancels the timer when unmounted before expiration", () => {
    renderToStaticMarkup(createElement(ActionToast, { feedback: { status: "success", message: "Resultado" } }));
    mocks.effects[0]()?.();
    vi.runAllTimers();
    expect(mocks.dismiss).not.toHaveBeenCalled();
  });
});
