import type { RefObject, SyntheticEvent } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const lifecycle = vi.hoisted(() => ({ effects: [] as (() => void | (() => void))[] }));

// Exercise the native dialog lifecycle without introducing a DOM test dependency.
vi.mock("react", async importOriginal => ({
  ...await importOriginal<typeof import("react")>(),
  useRef: (current: unknown) => ({ current }),
  useId: () => "idea-dialog-test",
  useState: (initial: unknown) => [initial, vi.fn()],
  useActionState: () => [{}, vi.fn(), false],
  useEffect: (effect: () => void | (() => void)) => { lifecycle.effects.push(effect); },
}));
vi.mock("../idea-actions", () => ({ submitCustomIdea: vi.fn() }));
import { CustomIdeaDialog } from "./custom-idea-dialog";

beforeEach(() => {
  lifecycle.effects = [];
  vi.stubGlobal("document", { body: { style: { overflow: "auto" } } });
  vi.stubGlobal("window", { innerHeight: 800, addEventListener: vi.fn(), removeEventListener: vi.fn() });
});
afterEach(() => { vi.unstubAllGlobals(); });

function mountDialog() {
  const onClose = vi.fn();
  const node = CustomIdeaDialog({ onClose });
  const props = node.props as {
    ref: RefObject<HTMLDialogElement | null>;
    onClose: (event: SyntheticEvent<HTMLDialogElement>) => void;
  };
  const queued: (() => void)[] = [];
  const element = {
    open: false,
    style: { setProperty: vi.fn() },
    showModal() { this.open = true; },
    close() {
      if (!this.open) return;
      this.open = false;
      queued.push(() => props.onClose({ currentTarget: element } as unknown as SyntheticEvent<HTMLDialogElement>));
    },
  };
  props.ref.current = element as unknown as HTMLDialogElement;
  return { element, onClose, setup: lifecycle.effects[0], flushClose: () => { while (queued.length) queued.shift()!(); } };
}

describe("custom idea dialog lifecycle", () => {
  it("stays open when Strict Mode's cleanup close event arrives after reopening", () => {
    const dialog = mountDialog();
    const cleanup = dialog.setup();
    expect(dialog.element.open).toBe(true);
    if (typeof cleanup === "function") cleanup();
    const finalCleanup = dialog.setup();
    dialog.flushClose();
    expect(dialog.element.open).toBe(true);
    expect(dialog.onClose).not.toHaveBeenCalled();
    expect(document.body.style.overflow).toBe("hidden");
    if (typeof finalCleanup === "function") finalCleanup();
    expect(document.body.style.overflow).toBe("auto");
  });

  it("notifies the parent after an actual native close", () => {
    const dialog = mountDialog();
    const cleanup = dialog.setup();
    dialog.element.close();
    dialog.flushClose();
    expect(dialog.onClose).toHaveBeenCalledOnce();
    expect(dialog.element.open).toBe(false);
    if (typeof cleanup === "function") cleanup();
  });
});
