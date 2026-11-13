import { isValidElement, type ReactElement, type ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ProductFormState } from "./actions";

const mocks = vi.hoisted(() => ({
  states: [] as unknown[], refs: [] as { current: unknown }[], stateIndex: 0, refIndex: 0,
  refresh: vi.fn(), replace: vi.fn(), submit: vi.fn(), action: null as null | ((previous: ProductFormState, form: FormData) => Promise<ProductFormState>),
}));
vi.mock("react", async original => ({
  ...await original<typeof import("react")>(),
  useState: (initial: unknown) => {
    const index = mocks.stateIndex++;
    if (!(index in mocks.states)) mocks.states[index] = typeof initial === "function" ? initial() : initial;
    return [mocks.states[index], (next: unknown) => { mocks.states[index] = typeof next === "function" ? next(mocks.states[index]) : next; }];
  },
  useRef: (initial: unknown) => mocks.refs[mocks.refIndex++] ??= { current: initial },
  useMemo: (calculate: () => unknown) => calculate(),
  useEffect: vi.fn(), useId: () => "save-help",
  useActionState: (action: typeof mocks.action) => { mocks.action = action; return [{}, vi.fn(), false]; },
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: mocks.refresh, replace: mocks.replace }) }));
vi.mock("./actions", () => ({ saveProduct: vi.fn() }));
vi.mock("./image-actions", () => ({ prepareProductImageUploads: vi.fn(), finalizeProductImageUpload: vi.fn() }));
vi.mock("@/lib/supabase/client", () => ({ createClient: vi.fn() }));
vi.mock("@/lib/catalog/product-submission", () => ({ submitProductWithImages: mocks.submit }));
import { ProductForm } from "./product-form";

type ElementProps = { children?: ReactNode; name?: string; id?: string; type?: string; onClick?: () => void; onChange?: (event: unknown) => void; value?: unknown; [key: string]: unknown };
function elements(node: ReactNode): ReactElement<ElementProps>[] {
  if (Array.isArray(node)) return node.flatMap(elements);
  if (!isValidElement<ElementProps>(node)) return [];
  return [node, ...elements(node.props.children)];
}
const props = {
  business: { currencyCode: "MXN", electricityRate: 1, laborHourlyCost: 50, defaultMarginPercent: 30 },
  materials: [{ id: "pla", name: "PLA", unit: "GRAM" as const, unitCost: 1 }],
  printers: [{ id: "printer", name: "Impresora", machineHourlyCost: 10, powerWatts: 100 }], categories: [{ name: "Figuras", isActive: true }],
};
function render(options = props) { mocks.stateIndex = 0; mocks.refIndex = 0; return ProductForm(options); }
const input = (form: ReactNode, name: string) => elements(form).find(element => element.props.name === name)!;
class Details { open = false; }

beforeEach(() => {
  vi.resetAllMocks(); mocks.states = []; mocks.refs = [];
  vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:preview");
  vi.stubGlobal("HTMLDetailsElement", Details);
});
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe("guided product form interactions", () => {
  it("opens a section from navigation without resetting entered fields", () => {
    let form = render();
    input(form, "name").props.onChange!({ target: { value: "Nombre conservado" } });
    form = render();
    const target = new Details(); const lookup = vi.fn(() => target);
    vi.stubGlobal("document", { getElementById: lookup });
    const navigation = elements(form).find(element => element.type === "nav")!;
    const link = elements(navigation.props.children).find(element => element.type === "a" && element.props.href === "#fabricacion-producto")!;
    link.props.onClick!();
    expect(target.open).toBe(true);
    expect(lookup).toHaveBeenCalledWith("fabricacion-producto");
    expect(input(render(), "name").props.value).toBe("Nombre conservado");
  });
  it("opens every enclosing details element when a hidden input is invalid", () => {
    const outer = { open: false, parentElement: { closest: () => null } };
    const inner = { open: false, parentElement: { closest: () => outer } };
    const form = render();
    form.props.onInvalidCapture({ target: { closest: () => inner } });
    expect(inner.open).toBe(true); expect(outer.open).toBe(true);
  });
  it("refreshes newly configured resources without clearing fields or the selected image batch", async () => {
    let form = render({ ...props, materials: [], printers: [], categories: [] });
    input(form, "name").props.onChange!({ target: { value: "Producto en progreso" } });
    const photo = new File(["photo"], "pieza.png", { type: "image/png" });
    elements(form).find(element => element.props.type === "file")!.props.onChange!({ currentTarget: { files: [photo], value: "" } });
    form = render({ ...props, materials: [], printers: [], categories: [] });
    const refresh = elements(form).find(element => element.type === "button" && element.props.children === "Actualizar recursos")!;
    refresh.props.onClick!(); expect(mocks.refresh).toHaveBeenCalledOnce();
    form = render();
    expect(input(form, "name").props.value).toBe("Producto en progreso");
    expect(input(form, "printerId").props.value).toBe("");
    expect(elements(form).some(element => element.props.children === "Quitar foto 1: pieza.png" || element.props["aria-label"] === "Quitar foto 1: pieza.png")).toBe(true);
    mocks.submit.mockResolvedValue({ status: "error", message: "Reintenta" });
    await mocks.action!({}, new FormData());
    expect(mocks.submit.mock.calls[0][2].files).toEqual([photo]);
    expect(input(render(), "name").props.value).toBe("Producto en progreso");
  });
  it("keeps draft/publication intents in the existing image submission pipeline", async () => {
    render(); const data = new FormData(); data.set("intent", "publish");
    mocks.submit.mockResolvedValue({ status: "success", productId: "saved" });
    await mocks.action!({}, data);
    expect(mocks.submit.mock.calls[0][1]).toBe(data);
    expect(data.get("intent")).toBe("publish");
    mocks.submit.mock.calls[0][3].onPublished();
    expect(mocks.replace).toHaveBeenCalledWith("/catalogo");
  });
});
