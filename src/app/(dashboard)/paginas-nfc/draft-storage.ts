import type { NfcProfileDraft } from "@/domain/nfc/draft";

const PREFIX = "nexus:nfc-profile-draft:";

export function readNfcDraft(key: string) {
  try { return window.sessionStorage.getItem(`${PREFIX}${key}`); }
  catch { return null; }
}

export function saveNfcDraft(key: string, draft: NfcProfileDraft) {
  try {
    window.sessionStorage.setItem(`${PREFIX}${key}`, JSON.stringify(draft));
  } catch {
    // The form remains usable if browser storage is disabled or full.
  }
}

export function clearNfcDrafts() {
  try {
    for (let index = window.sessionStorage.length - 1; index >= 0; index -= 1) {
      const key = window.sessionStorage.key(index);
      if (key?.startsWith(PREFIX)) window.sessionStorage.removeItem(key);
    }
  } catch {
    // Publishing succeeds even when browser storage is unavailable.
  }
}
