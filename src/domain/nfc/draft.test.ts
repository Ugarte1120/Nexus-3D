import { describe, expect, it } from "vitest";
import { parseNfcProfileDraft, type NfcProfileDraft } from "./draft";

const draft: NfcProfileDraft = {
  name: "Taller Nexus", slug: "taller-nexus", customSlug: false,
  tagline: "Impresión 3D", whatsapp: "+52 55 1234 5678", phone: "", secondaryPhone: "", address: "CDMX", removeImage: false,
};

describe("NFC profile draft", () => {
  it("restores a valid text draft", () => {
    expect(parseNfcProfileDraft(JSON.stringify(draft))).toEqual(draft);
  });

  it.each([null, "invalid", "null", "[]", "{}", '{"name":"Incomplete"}'])("ignores invalid saved drafts: %s", raw => {
    expect(parseNfcProfileDraft(raw)).toBeNull();
  });
});
