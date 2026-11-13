import { createElement, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ active: null as string | null, refIndex: 0, refs: [] as { current: { focus: ReturnType<typeof vi.fn> } }[] }));
vi.mock("react", async original => ({
  ...await original<typeof import("react")>(),
  useId: () => "workspace",
  useState: () => [mocks.active, (value: string | null) => { mocks.active = value; }],
  useRef: () => mocks.refs[mocks.refIndex++],
}));
import { InventoryWorkspace } from "./inventory-workspace";

const props = {
  children: createElement("p", null, "Existencias"),
  materialForm: createElement("input", { name: "materialName", defaultValue: "PLA pendiente" }),
  movementForm: createElement("input", { name: "movementNote", defaultValue: "Compra pendiente" }),
};
function buttons(node: ReactNode): ReactElement<{ children?: ReactNode; onClick: () => void }>[] {
  if (Array.isArray(node)) return node.flatMap(buttons);
  if (!node || typeof node !== "object" || !("props" in node)) return [];
  const element = node as ReactElement<{ children?: ReactNode; onClick: () => void }>;
  return [...(element.type === "button" ? [element] : []), ...buttons(element.props.children)];
}
function tree() { mocks.refIndex = 0; return InventoryWorkspace(props); }
function click(label: string) { buttons(tree()).find(button => Array.isArray(button.props.children) && button.props.children.includes(label))!.props.onClick(); }
const html = () => renderToStaticMarkup(tree());
beforeEach(() => {
  mocks.active = null; mocks.refIndex = 0;
  mocks.refs = Array.from({ length: 4 }, () => ({ current: { focus: vi.fn() } }));
  vi.stubGlobal("requestAnimationFrame", (callback: () => void) => { callback(); return 1; });
});
afterEach(() => vi.unstubAllGlobals());

describe("on-demand inventory forms", () => {
  it("starts with collapsed forms and visible stock", () => {
    const markup = html();
    expect(markup.match(/hidden=""/g)).toHaveLength(2);
    expect(markup.match(/aria-expanded="false"/g)).toHaveLength(2);
    expect(markup).toContain("Existencias");
  });
  it("opens one panel, focuses its heading, and preserves both form subtrees while switching", () => {
    click("Nuevo material");
    expect(mocks.active).toBe("material");
    expect(mocks.refs[2].current.focus).toHaveBeenCalledOnce();
    click("Registrar movimiento");
    expect(mocks.active).toBe("movement");
    expect(mocks.refs[3].current.focus).toHaveBeenCalledOnce();
    const markup = html();
    expect(markup.match(/hidden=""/g)).toHaveLength(1);
    expect(markup).toContain('name="materialName" value="PLA pendiente"');
    expect(markup).toContain('name="movementNote" value="Compra pendiente"');
    expect(markup).toContain('aria-expanded="true" aria-controls="workspace-movement"');
  });
  it("closes an expanded form and returns focus to its trigger", () => {
    click("Nuevo material"); click("Cerrar");
    expect(mocks.active).toBeNull();
    expect(mocks.refs[0].current.focus).toHaveBeenCalledOnce();
    expect(html().match(/hidden=""/g)).toHaveLength(2);
  });
  it("toggles the currently expanded form with the same trigger", () => {
    click("Registrar movimiento"); click("Registrar movimiento");
    expect(mocks.active).toBeNull();
    expect(mocks.refs[1].current.focus).toHaveBeenCalledOnce();
  });
});
