import { isValidElement, type ReactElement, type ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ state: null as unknown }));
vi.mock("react", async original => ({
  ...await original<typeof import("react")>(),
  useId: () => "help",
  useState: () => [mocks.state, (next: unknown) => { mocks.state = next; }],
}));
import { MachineTimeField } from "./machine-time-field";
import { ManualPriceField } from "./manual-price-field";

type Props = { children?: ReactNode; type?: string; value?: string; className?: string; id?: string; htmlFor?: string; "aria-label"?: string; onChange?: (event: { target: { value: string } }) => void; onClick?: () => void };
function elements(node: ReactNode): ReactElement<Props>[] {
  if (Array.isArray(node)) return node.flatMap(elements);
  if (!isValidElement<Props>(node)) return [];
  return [node, ...elements(node.props.children)];
}
beforeEach(() => { mocks.state = null; });

describe("pricing field interactions", () => {
  it("places the amount and compact unit selector in one row with accessible labels", () => {
    const form = MachineTimeField({ minutes: "90", unit: "minutes", onChange: vi.fn(), className: "h-11" });
    const row = elements(form).find(item => item.props.className?.includes("grid-cols-[minmax(0,1fr)_7rem]"))!;
    const controls = elements(row).filter(item => item.type === "input" || item.type === "select");
    expect(controls.map(item => item.type)).toEqual(["input", "select"]);
    expect(controls[0].props.className).toBe(controls[1].props.className);
    const label = elements(form).find(item => item.type === "label")!;
    expect(label.props.htmlFor).toBe(controls[0].props.id);
    expect(controls[1].props["aria-label"]).toBe("Unidad de tiempo");
  });
  it("converts unit selection without changing the underlying duration", () => {
    const onChange = vi.fn();
    const form = MachineTimeField({ minutes: "90", unit: "minutes", onChange, className: "field" });
    elements(form).find(item => item.type === "select")!.props.onChange!({ target: { value: "hours" } });
    expect(onChange).toHaveBeenCalledWith("90", "hours");
    const changed = MachineTimeField({ minutes: "90", unit: "hours", onChange, className: "field" });
    expect(elements(changed).find(item => item.props.type === "number")!.props.value).toBe("1.5");
  });
  it("keeps decimal hour input stable while storing rounded whole minutes", () => {
    const onChange = vi.fn();
    let form = MachineTimeField({ minutes: "60", unit: "hours", onChange, className: "field" });
    elements(form).find(item => item.props.type === "number")!.props.onChange!({ target: { value: "1.01" } });
    expect(onChange).toHaveBeenCalledWith("61", "hours");
    form = MachineTimeField({ minutes: "61", unit: "hours", onChange, className: "field" });
    expect(elements(form).find(item => item.props.type === "number")!.props.value).toBe("1.01");
    elements(form).find(item => item.props.type === "number")!.props.onChange!({ target: { value: "" } });
    expect(onChange).toHaveBeenLastCalledWith("", "hours");
  });
  it("clears the override with the restore button", () => {
    const onChange = vi.fn();
    const form = ManualPriceField({ value: "149.50", onChange, currency: "MXN", className: "field" });
    elements(form).find(item => item.type === "button")!.props.onClick!();
    expect(onChange).toHaveBeenCalledWith("");
    const automatic = ManualPriceField({ value: "", onChange, currency: "MXN", className: "field" });
    expect(elements(automatic).some(item => item.type === "button")).toBe(false);
  });
});
