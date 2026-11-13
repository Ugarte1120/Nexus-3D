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

const orders = [{ id: "order", label: "PED-01", balance: "100.00", balanceLabel: "$100" }];
const render = (options = orders, initialOrderId?: string) => renderToStaticMarkup(createElement(PaymentForm, { orders: options, currency: "ARS", initialRequestId: "request", initialOrderId }));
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
  it("shows the selected balance and limits the amount as guidance", () => {
    const html = render();
    expect(html).toContain("Saldo pendiente: $100");
    expect(html).toContain('max="100.00"');
  });
  it("preselects the contextual order and preserves it after success", async () => {
    mocks.values = [];
    const html = render(orders, "order");
    expect(html).toContain('<option value="order" selected=""');
    mocks.submit.mockResolvedValue({ status: "success" });
    await mocks.action!({}, new FormData());
    expect(mocks.setters[0]).toHaveBeenCalledWith("order");
  });
  it("disables collection for a settled order and explains why", () => {
    expect(render([{ ...orders[0], balance: "0.00", balanceLabel: "$0" }])).toMatch(/<button\b[^>]*disabled=""/);
    expect(render([])).toContain("No hay pedidos con saldo pendiente");
  });
  it("keeps actionable errors visible next to the form", () => {
    mocks.state = { status: "error", message: "El cobro supera el saldo pendiente." };
    expect(render()).toContain('role="alert"');
    mocks.index = 0;
    expect(render()).toContain("El cobro supera el saldo pendiente.");
  });
});
