import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ hook: vi.fn(), filter: vi.fn(), remember: vi.fn() }));
vi.mock("react", async original => ({ ...await original<typeof import("react")>(), useId: () => "inbox-test" }));
vi.mock("./use-operations-inbox", () => ({ useOperationsInbox: mocks.hook }));
import { OperationsInbox } from "./operations-inbox";

const labels = { PRINTING: "Imprimiendo", COMPLETED: "Completado" };
const props = { storageKey: "scoped-key", labels, closedStatuses: ["COMPLETED"], emptyMessage: "No jobs", rows: Array.from({ length: 40 }, (_, index) => ({ id: String(index), status: "PRINTING", search: "Ana", content: `Item ${index}` })) };
beforeEach(() => {
  vi.resetAllMocks();
  mocks.hook.mockReturnValue({ tab: "all", query: "Ana", status: "PRINTING", limit: 36, ready: true, filter: mocks.filter, remember: mocks.remember });
});

describe("operations inbox restored presentation", () => {
  it("renders restored filters and batches rather than resetting to twelve records", () => {
    const html = renderToStaticMarkup(OperationsInbox(props));
    expect(mocks.hook).toHaveBeenCalledWith("scoped-key", "active", labels, ["COMPLETED"]);
    expect(html).toContain('value="Ana"');
    expect(html).toContain('<option value="PRINTING" selected=""');
    expect(html).toContain("36 de 40 resultados");
    expect(html).toContain("Item 35"); expect(html).not.toContain("Item 36");
    expect(html).toContain('aria-busy="false"');
  });
  it("captures position before an ordinary detail-link navigation", () => {
    const section = OperationsInbox(props);
    const link = { target: "", hasAttribute: () => false };
    section.props.onClickCapture({ target: { closest: () => link }, button: 0 });
    expect(mocks.remember).toHaveBeenCalledOnce();
  });
  it("does not freeze scroll when clicking controls or opening a new tab", () => {
    const section = OperationsInbox(props);
    section.props.onClickCapture({ target: { closest: () => null }, button: 0 });
    for (const extra of [{ ctrlKey: true }, { metaKey: true }, { shiftKey: true }, { altKey: true }, { button: 1 }]) {
      section.props.onClickCapture({ target: { closest: () => ({ target: "", hasAttribute: () => false }) }, button: 0, ...extra });
    }
    section.props.onClickCapture({ target: { closest: () => ({ target: "_blank", hasAttribute: () => false }) }, button: 0 });
    expect(mocks.remember).not.toHaveBeenCalled();
  });
  it("wires tab changes, clearing and showing more to persisted state updates", () => {
    const section = OperationsInbox(props);
    const [tabs, , results, more] = section.props.children;
    tabs.props.children[1].props.onClick();
    expect(mocks.filter).toHaveBeenLastCalledWith("closed", "Ana", "");
    results.props.children[0].props.children[1].props.onClick();
    expect(mocks.filter).toHaveBeenLastCalledWith("all", "", "");
    more.props.onClick();
    expect(mocks.filter).toHaveBeenLastCalledWith("all", "Ana", "PRINTING", 48);
  });
});
