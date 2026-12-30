import { afterEach, describe, expect, it, vi } from "vitest";
import { clearNfcDrafts, saveNfcDraft } from "./draft-storage";

const dispatchEvent = vi.fn();
const storage = {
  entries: new Map<string, string>(),
  setItem(key: string, value: string) { this.entries.set(key, value); },
  get length() { return this.entries.size; },
  key(index: number) { return [...this.entries.keys()][index] ?? null; },
  removeItem(key: string) { this.entries.delete(key); },
};

afterEach(() => {
  vi.unstubAllGlobals();
  storage.entries.clear();
  dispatchEvent.mockClear();
});

describe("NFC draft storage", () => {
  it("persists edits without synchronously dispatching a store update", () => {
    vi.stubGlobal("window", { sessionStorage: storage, dispatchEvent });
    const draft = { name: "Albus", slug: "albus", customSlug: false, tagline: "", whatsapp: "", phone: "", secondaryPhone: "", address: "", removeImage: false };
    saveNfcDraft("new", draft);
    expect(storage.entries.get("nexus:nfc-profile-draft:new")).toBe(JSON.stringify(draft));
    expect(dispatchEvent).not.toHaveBeenCalled();
  });

  it("clears only NFC drafts after publishing", () => {
    storage.entries.set("nexus:nfc-profile-draft:new", "draft");
    storage.entries.set("unrelated", "keep");
    vi.stubGlobal("window", { sessionStorage: storage, dispatchEvent });
    clearNfcDrafts();
    expect(storage.entries.has("nexus:nfc-profile-draft:new")).toBe(false);
    expect(storage.entries.get("unrelated")).toBe("keep");
    expect(dispatchEvent).not.toHaveBeenCalled();
  });
});
