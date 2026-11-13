import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { serializeOperationsState } from "@/domain/operations/inbox-state";

type Effect = { deps: unknown[]; setup: () => void | (() => void); cleanup?: () => void; dirty: boolean };
const mocks = vi.hoisted(() => ({ states: [] as unknown[], refs: [] as { current: unknown }[], effects: [] as Effect[], stateIndex: 0, refIndex: 0, effectIndex: 0 }));
vi.mock("react", async original => ({
  ...await original<typeof import("react")>(),
  useState: (initial: unknown) => {
    const index = mocks.stateIndex++;
    if (!(index in mocks.states)) mocks.states[index] = typeof initial === "function" ? initial() : initial;
    return [mocks.states[index], (next: unknown) => { mocks.states[index] = next; }];
  },
  useRef: (initial: unknown) => {
    const index = mocks.refIndex++;
    return mocks.refs[index] ??= { current: initial };
  },
  useEffect: (setup: Effect["setup"], deps: unknown[]) => {
    const index = mocks.effectIndex++;
    const previous = mocks.effects[index];
    if (previous && deps.every((dep, i) => Object.is(dep, previous.deps[i]))) return;
    mocks.effects[index] = { setup, deps, cleanup: previous?.cleanup, dirty: true };
  },
}));
import { useOperationsInbox } from "./use-operations-inbox";

const labels = { PRINTING: "Imprimiendo", COMPLETED: "Completado" };
const closed = ["COMPLETED"];
const saved = { tab: "all" as const, query: "Ana", status: "PRINTING", limit: 36, scrollY: 1450 };
const capture = vi.fn();
function Harness({ storageKey }: { storageKey: string }) { capture(useOperationsInbox(storageKey, "active", labels, closed)); return null; }
function render(storageKey = "orders:user") {
  mocks.stateIndex = 0; mocks.refIndex = 0; mocks.effectIndex = 0;
  renderToStaticMarkup(createElement(Harness, { storageKey }));
  return capture.mock.lastCall![0] as ReturnType<typeof useOperationsInbox>;
}
function effects() {
  for (const effect of mocks.effects) if (effect.dirty) {
    effect.dirty = false; effect.cleanup?.();
    effect.cleanup = effect.setup() || undefined;
  }
}
const data = new Map<string, string>();
const storage = { getItem: vi.fn((key: string) => data.get(key) ?? null), setItem: vi.fn((key: string, value: string) => { data.set(key, value); }) };
const events = new Map<string, Set<() => void>>();
const frames = new Map<number, FrameRequestCallback>();
const browser = {
  scrollY: 0, location: { hash: "" }, scrollTo: vi.fn(),
  addEventListener: vi.fn((name: string, listener: () => void) => { if (!events.has(name)) events.set(name, new Set()); events.get(name)!.add(listener); }),
  removeEventListener: vi.fn((name: string, listener: () => void) => { events.get(name)?.delete(listener); }),
};
const emit = (name: string) => events.get(name)?.forEach(listener => listener());
function flushFrames() {
  while (frames.size) for (const [id, callback] of [...frames]) { frames.delete(id); callback(0); }
}
function unmount() { mocks.effects.forEach(effect => effect.cleanup?.()); mocks.states = []; mocks.refs = []; mocks.effects = []; }
async function hydrate(key = "orders:user") { render(key); effects(); await Promise.resolve(); const inbox = render(key); effects(); return inbox; }

beforeEach(() => {
  vi.clearAllMocks(); mocks.states = []; mocks.refs = []; mocks.effects = [];
  data.clear(); frames.clear(); events.clear(); browser.scrollY = 0; browser.location.hash = "";
  storage.getItem.mockImplementation(key => data.get(key) ?? null);
  storage.setItem.mockImplementation((key, value) => { data.set(key, value); });
  vi.stubGlobal("sessionStorage", storage); vi.stubGlobal("window", browser);
  let frameId = 0;
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => { frames.set(++frameId, callback); return frameId; });
  vi.stubGlobal("cancelAnimationFrame", (id: number) => { frames.delete(id); });
});
afterEach(() => vi.unstubAllGlobals());

describe("operations inbox continuity", () => {
  it("hydrates saved state without writing default filters over it", async () => {
    data.set("orders:user", serializeOperationsState(saved));
    expect(render().ready).toBe(false); expect(storage.getItem).not.toHaveBeenCalled();
    effects(); await Promise.resolve(); const inbox = render(); effects();
    expect(inbox).toMatchObject({ ...saved, ready: true });
    expect(storage.setItem).not.toHaveBeenCalled();
    expect(browser.scrollTo).not.toHaveBeenCalled();
    flushFrames(); expect(browser.scrollTo).toHaveBeenCalledWith({ top: 1450, behavior: "instant" });
  });
  it("persists edits synchronously, resets batches on filter changes and restores on return", async () => {
    let inbox = await hydrate(); flushFrames();
    inbox.filter("all", "Ana", "PRINTING", 36);
    expect(JSON.parse(data.get("orders:user")!)).toMatchObject({ query: "Ana", limit: 36 });
    inbox = render(); inbox.filter("closed", "Ana", "");
    expect(JSON.parse(data.get("orders:user")!)).toMatchObject({ tab: "closed", query: "Ana", status: "", limit: 12 });
    unmount(); inbox = await hydrate();
    expect(inbox).toMatchObject({ tab: "closed", query: "Ana", limit: 12 });
  });
  it("restores expanded batches and the captured position when returning from detail", async () => {
    const inbox = await hydrate(); flushFrames();
    inbox.filter("all", "Ana", "", 36);
    browser.scrollY = 1800; inbox.remember();
    // Router scrolling after departure must not overwrite the list snapshot.
    browser.scrollY = 0; emit("scroll"); unmount();
    expect((await hydrate()).limit).toBe(36);
    flushFrames(); expect(browser.scrollTo).toHaveBeenLastCalledWith({ top: 1800, behavior: "instant" });
  });
  it("saves the latest tracked position on pagehide and unmount", async () => {
    await hydrate(); flushFrames();
    browser.scrollY = 800; emit("scroll"); emit("pagehide");
    expect(JSON.parse(data.get("orders:user")!).scrollY).toBe(800);
    browser.scrollY = 900; emit("scroll"); unmount();
    expect(JSON.parse(data.get("orders:user")!).scrollY).toBe(900);
    expect(events.get("scroll")?.size).toBe(0);
  });
  it("does not override a scheduling anchor with saved list scroll", async () => {
    data.set("orders:user", serializeOperationsState(saved)); browser.location.hash = "#programar-trabajo";
    expect(await hydrate()).toMatchObject({ query: "Ana", limit: 36 });
    flushFrames(); expect(browser.scrollTo).not.toHaveBeenCalled();
  });
  it("keeps filters functional with blocked browser storage", async () => {
    storage.getItem.mockImplementation(() => { throw new Error("blocked"); });
    storage.setItem.mockImplementation(() => { throw new Error("quota"); });
    const inbox = await hydrate();
    expect(inbox.ready).toBe(true);
    inbox.filter("all", "Pieza", "");
    expect(render()).toMatchObject({ tab: "all", query: "Pieza" });
    expect(() => { emit("pagehide"); unmount(); }).not.toThrow();
  });
  it("cancels hydration and scroll frames on unmount, including Strict Mode replay", async () => {
    render(); effects(); unmount(); await Promise.resolve();
    expect(storage.getItem).not.toHaveBeenCalled(); expect(storage.setItem).not.toHaveBeenCalled();
    await hydrate(); unmount(); flushFrames();
    expect(browser.scrollTo).not.toHaveBeenCalled();
  });
  it("does not scroll over a user's interaction before restoration finishes", async () => {
    data.set("orders:user", serializeOperationsState(saved));
    const inbox = await hydrate(); inbox.filter("active", "New search", "");
    flushFrames(); expect(browser.scrollTo).not.toHaveBeenCalled();
  });
  it("keeps a different module or account isolated on remount", async () => {
    const inbox = await hydrate(); inbox.filter("all", "Private search", "");
    unmount(); expect(await hydrate("production:other-user")).toMatchObject({ query: "", status: "", limit: 12 });
  });
  it("persists clearing filters while keeping the current tab", async () => {
    data.set("orders:user", serializeOperationsState(saved));
    const inbox = await hydrate(); inbox.filter("all", "", ""); unmount();
    expect(await hydrate()).toMatchObject({ tab: "all", query: "", status: "", limit: 12 });
  });
});
