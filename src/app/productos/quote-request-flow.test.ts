import { isValidElement, type ReactElement, type ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { QuoteRequestFormState } from "./actions";

const mocks = vi.hoisted(() => ({
  states: [] as unknown[], index: 0, result: {} as QuoteRequestFormState,
  action: null as null | ((previous: QuoteRequestFormState, data: FormData) => Promise<QuoteRequestFormState>),
  submit: vi.fn(), clear: vi.fn(), items: [{ id: "one", slug: "lamp", name: "Lámpara", quantity: 2, message: "Azul" }],
}));
vi.mock("react", async original => ({
  ...await original<typeof import("react")>(),
  useState: (initial: unknown) => {
    const index = mocks.index++;
    if (!(index in mocks.states)) mocks.states[index] = initial;
    return [mocks.states[index], (next: unknown) => { mocks.states[index] = typeof next === "function" ? next(mocks.states[index]) : next; }];
  },
  useActionState: (action: typeof mocks.action) => { mocks.action = action; return [mocks.result, vi.fn(), false]; },
}));
vi.mock("./actions", () => ({ submitQuoteRequest: mocks.submit }));
vi.mock("./_components/quote-list-store", () => ({ useQuoteList: () => mocks.items, clearSubmittedItems: mocks.clear, removeListItem: vi.fn(), updateListItem: vi.fn() }));
import { QuoteRequestForm } from "./quote-request-form";
import { QuoteList } from "./_components/quote-list";
import { RequestConfirmation } from "./_components/request-confirmation";

type Props = { children?: ReactNode; name?: string; value?: string; onChange?: (event: { target: { value: string } }) => void; [key: string]: unknown };
function elements(node: ReactNode): ReactElement<Props>[] {
  if (Array.isArray(node)) return node.flatMap(elements);
  if (!isValidElement<Props>(node)) return [];
  return [node, ...elements(node.props.children)];
}
function renderForm(onSuccess?: (state: QuoteRequestFormState, phone: string, message: string) => void) {
  mocks.index = 0;
  return QuoteRequestForm({ productId: "one", productName: "Lámpara", onSuccess });
}
beforeEach(() => { vi.clearAllMocks(); mocks.states = []; mocks.result = {}; mocks.items = [{ id: "one", slug: "lamp", name: "Lámpara", quantity: 2, message: "Azul" }]; });

describe("public request submission continuity", () => {
  it("replaces a successful product form with its actual submitted summary", async () => {
    const form = renderForm();
    for (const [name, value] of [["phone", "5512345678"], ["quantity", "3"], ["message", "Con nombre"]]) {
      elements(form).find(node => node.props.name === name)!.props.onChange!({ target: { value } });
    }
    renderForm();
    mocks.submit.mockResolvedValue({ status: "success", requestId: "saved" });
    mocks.result = await mocks.action!({}, new FormData());
    const confirmation = renderForm();
    expect(confirmation.type).toBe(RequestConfirmation);
    expect(confirmation.props).toMatchObject({ requestId: "saved", phone: "5512345678", items: [{ name: "Lámpara", quantity: 3, message: "Con nombre" }] });
  });
  it.each(["validation", "network"])("retains inputs and skips list cleanup after a %s error", async kind => {
    const onSuccess = vi.fn();
    const form = renderForm(onSuccess);
    elements(form).find(node => node.props.name === "phone")!.props.onChange!({ target: { value: "5512345678" } });
    renderForm(onSuccess);
    if (kind === "network") mocks.submit.mockRejectedValue(new Error("offline"));
    else mocks.submit.mockResolvedValue({ status: "error", message: "Revisa tus datos" });
    mocks.result = await mocks.action!({}, new FormData());
    expect(onSuccess).not.toHaveBeenCalled();
    const retry = renderForm(onSuccess);
    expect(retry.type).toBe("form");
    expect(elements(retry).find(node => node.props.name === "phone")!.props.value).toBe("5512345678");
  });
  it("keeps the submitted list snapshot after clearing the editable list", () => {
    mocks.index = 0;
    const view = QuoteList();
    const form = elements(view).find(node => node.type === QuoteRequestForm)!;
    const submitted = mocks.items;
    (form.props.onSuccess as (state: QuoteRequestFormState, phone: string, message: string) => void)({ status: "success", requestId: "list-saved" }, "5512345678", "Regalo");
    expect(mocks.clear).toHaveBeenCalledWith(submitted);
    mocks.items = [];
    submitted[0].quantity = 99;
    mocks.index = 0;
    const confirmation = elements(QuoteList()).find(node => node.type === RequestConfirmation)!;
    expect(confirmation.props).toMatchObject({ requestId: "list-saved", phone: "5512345678", message: "Regalo", items: [{ name: "Lámpara", quantity: 2, message: "Azul" }] });
  });
});
