import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { OperationState } from "@/domain/operations/status-actions";

const mocks = vi.hoisted(() => ({
  submit: vi.fn(), pending: false, state: {} as OperationState,
  values: [] as string[], setters: [] as ReturnType<typeof vi.fn>[], index: 0,
  action: null as null | ((previous: OperationState, data: FormData) => Promise<OperationState>),
}));
vi.mock("./payment-action", () => ({ submitPayment: mocks.submit }));
vi.mock("../_components/action-toast", () => ({ ActionToast: () => null }));
vi.mock("react", async original => ({
  ...await original<typeof import("react")>(),
  useState: (initial: string) => {
    const index = mocks.index++;
    const setter = vi.fn();
    mocks.setters.push(setter);
    return [mocks.values[index] ?? initial, setter];
  },
  useActionState: (action: typeof mocks.action) => {
    mocks.action = action;
    return [mocks.state, vi.fn(), mocks.pending];
  },
}));
import { PaymentForm } from "./payment-form";

const render = (orders = [{ id: "order", label: "PED-01 · Saldo $100" }]) => renderToStaticMarkup(createElement(PaymentForm, { orders, currency: "ARS", initialRequestId: "request" }));
beforeEach(() => {
  mocks.submit.mockReset(); mocks.pending = false; mocks.state = {};
  mocks.values = ["order", "120", "Anticipo", "request"];
  mocks.setters = []; mocks.index = 0; mocks.action = null;
});

describe("payment form", () => {
  it("preserves controlled inputs and the retry key after a rejected payment", async () => {
    const html = render();
    expect(html).toContain('value="120"');
    expect(html).toContain('value="Anticipo"');
    expect(html).toContain('name="requestId" value="request"');
    const feedback = { status: "error", message: "El cobro supera el saldo pendiente del pedido." };
    mocks.submit.mockResolvedValue(feedback);
    const data = new FormData();
    expect(await mocks.action!({}, data)).toBe(feedback);
    expect(mocks.submit).toHaveBeenCalledWith({}, data);
    mocks.setters.forEach(setter => expect(setter).not.toHaveBeenCalled());
  });
  it("clears inputs and rotates the retry key only after success", async () => {
    render();
    mocks.submit.mockResolvedValue({ status: "success", message: "Cobro registrado correctamente." });
    await mocks.action!({}, new FormData());
    mocks.setters.slice(0, 3).forEach(setter => expect(setter).toHaveBeenCalledWith(""));
    expect(mocks.setters[3]).toHaveBeenCalledWith(expect.stringMatching(/^[0-9a-f-]{36}$/));
  });
  it("locks all editable fields while submitting", () => {
    mocks.pending = true;
    expect(render()).toContain('<fieldset disabled=""');
  });
  it("disables submission when there are no eligible orders", () => {
    expect(render([])).toMatch(/<button\b[^>]*disabled=""/);
  });
});
