import { isValidElement, type ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  state: [] as unknown[],
  stateIndex: 0,
  refs: [] as { current: unknown }[],
  refIndex: 0,
  effects: [] as (() => void | (() => void))[],
}));

vi.mock("react", async original => {
  const actual = await original<typeof import("react")>();
  return {
    ...actual,
    useActionState: () => [{}, vi.fn(), false],
    useState: (initial: unknown) => {
      const index = mocks.stateIndex++;
      if (!(index in mocks.state)) mocks.state[index] = typeof initial === "function" ? (initial as () => unknown)() : initial;
      return [mocks.state[index], (next: unknown) => { mocks.state[index] = typeof next === "function" ? (next as (current: unknown) => unknown)(mocks.state[index]) : next; }];
    },
    useRef: (initial: unknown) => {
      const index = mocks.refIndex++;
      if (!(index in mocks.refs)) mocks.refs[index] = { current: initial };
      return mocks.refs[index];
    },
    useEffect: (effect: () => void | (() => void)) => { mocks.effects.push(effect); },
    startTransition: (callback: () => void) => callback(),
  };
});
vi.mock("@/lib/dashboard-refresh", () => ({ setDashboardRefreshPaused: vi.fn() }));
vi.mock("./draft-storage", () => ({ readNfcDraft: vi.fn(() => null), saveNfcDraft: vi.fn() }));
vi.mock("./actions", () => ({ saveNfcProfile: vi.fn() }));

import { NfcProfileForm } from "./nfc-profile-form";

function elementWith(root: ReactNode, predicate: (element: { type: unknown; props: Record<string, unknown> }) => boolean): { type: unknown; props: Record<string, unknown> } | null {
  if (Array.isArray(root)) {
    for (const child of root) { const found = elementWith(child, predicate); if (found) return found; }
    return null;
  }
  if (!isValidElement(root)) return null;
  const element = root as { type: unknown; props: Record<string, unknown> };
  if (predicate(element)) return element;
  return elementWith(element.props.children as ReactNode, predicate);
}

function renderForm() {
  mocks.stateIndex = 0;
  mocks.refIndex = 0;
  return NfcProfileForm({ pagesBaseUrl: "https://ugarte1120.github.io/Nexus-3D/nfc", initialValues: { name: "", slug: "", tagline: "", whatsapp: "", phone: "", secondaryPhone: "", address: "" } });
}

beforeEach(() => { mocks.state = []; mocks.stateIndex = 0; mocks.refs = []; mocks.refIndex = 0; mocks.effects = []; });
afterEach(() => vi.clearAllMocks());

describe("NFC profile form live preview", () => {
  it("updates the preview and enables publish as the name is typed", () => {
    let tree = renderForm();
    const nameInput = elementWith(tree, element => element.type === "input" && element.props.name === "name");
    expect(nameInput).not.toBeNull();
    (nameInput!.props.onInput as (event: unknown) => void)({ currentTarget: { value: "Albus" } });

    tree = renderForm();
    const previewName = elementWith(tree, element => element.type === "h3");
    const submit = elementWith(tree, element => element.type === "button" && String(element.props.children).includes("Crear y publicar"));
    expect(previewName?.props.children).toBe("Albus");
    expect(submit?.props.disabled).toBe(false);
  });

  it("places the mobile preview before the create and cancel actions", () => {
    const tree = renderForm() as { props: { children: ReactNode[] } };
    const children = tree.props.children;
    const previewIndex = children.findIndex(child => isValidElement(child) && child.type === "aside");
    const actionsIndex = children.findIndex(child => elementWith(child, element => element.type === "button" && String(element.props.children).includes("Crear y publicar")) !== null);
    expect(previewIndex).toBeGreaterThan(-1);
    expect(actionsIndex).toBeGreaterThan(previewIndex);
  });

  it("reveals the additional phone input only after its button is pressed", () => {
    let tree = renderForm();
    expect(elementWith(tree, element => element.type === "input" && element.props.name === "secondaryPhone")).toBeNull();
    const addButton = elementWith(tree, element => element.type === "button" && String(element.props.children).includes("Agregar teléfono adicional"));
    expect(addButton).not.toBeNull();
    (addButton!.props.onClick as () => void)();
    tree = renderForm();
    expect(elementWith(tree, element => element.type === "input" && element.props.name === "secondaryPhone")).not.toBeNull();
  });
});
