export type NfcProfileDraft = {
  name: string;
  slug: string;
  customSlug: boolean;
  tagline: string;
  whatsapp: string;
  phone: string;
  secondaryPhone: string;
  address: string;
  removeImage: boolean;
};

export function parseNfcProfileDraft(raw: string | null): NfcProfileDraft | null {
  if (!raw) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== "object") return null;
    const draft = value as Record<string, unknown>;
    if (["name", "slug", "tagline", "whatsapp", "phone", "address"].some(key => typeof draft[key] !== "string")) return null;
    if (draft.secondaryPhone !== undefined && typeof draft.secondaryPhone !== "string") return null;
    if (typeof draft.customSlug !== "boolean" || typeof draft.removeImage !== "boolean") return null;
    return {
      name: draft.name as string,
      slug: draft.slug as string,
      customSlug: draft.customSlug,
      tagline: draft.tagline as string,
      whatsapp: draft.whatsapp as string,
      phone: draft.phone as string,
      secondaryPhone: typeof draft.secondaryPhone === "string" ? draft.secondaryPhone : "",
      address: draft.address as string,
      removeImage: draft.removeImage,
    };
  } catch {
    return null;
  }
}
