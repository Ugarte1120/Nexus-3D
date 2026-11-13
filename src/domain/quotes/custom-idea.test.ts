import { describe, expect, it } from "vitest";
import { MAX_IDEA_IMAGE_BYTES, parseCustomIdea, validateIdeaImages } from "./custom-idea";

function ideaForm() {
  const form = new FormData();
  Object.entries({ submissionId: "00000000-0000-4000-8000-000000000001", name: "  Customer  ", phone: "5512345678", email: " PERSON@EXAMPLE.COM ", quantity: "3", message: "  A custom lamp  " }).forEach(([key, value]) => form.set(key, value));
  return form;
}

describe("custom idea input", () => {
  it("accepts requests without products or images and normalizes contact fields", () => {
    expect(parseCustomIdea(ideaForm())).toEqual({ id: "00000000-0000-4000-8000-000000000001", name: "Customer", phone: "5512345678", email: "person@example.com", ideaQuantity: 3, message: "A custom lamp", files: [] });
  });
  it("accepts an optional email and empty browser file input", () => {
    const data = ideaForm(); data.delete("email"); data.append("references", new File([], "", { type: "application/octet-stream" }));
    expect(parseCustomIdea(data).email).toBeNull();
    expect(parseCustomIdea(data).files).toEqual([]);
  });
  it.each([["name", ""], ["phone", "123"], ["email", "bad"], ["message", " "], ["message", "a".repeat(2001)], ["quantity", "0"], ["quantity", "1.5"], ["quantity", "1000001"], ["submissionId", "bad"]])("rejects invalid %s", (key, value) => {
    const data = ideaForm(); data.set(key, value);
    expect(() => parseCustomIdea(data)).toThrow();
  });
  it("accepts three images within the total limit", () => {
    expect(() => validateIdeaImages(Array.from({ length: 3 }, () => ({ type: "image/png", size: 1000 })))).not.toThrow();
  });
  it("rejects too many images, unsupported types and oversized totals", () => {
    for (const files of [Array.from({ length: 4 }, () => ({ type: "image/png", size: 1 })), [{ type: "image/svg+xml", size: 100 }], [{ type: "image/png", size: MAX_IDEA_IMAGE_BYTES }, { type: "image/png", size: 1 }]]) {
      expect(() => validateIdeaImages(files)).toThrow();
    }
  });
  it("rejects a client-supplied URL masquerading as an uploaded reference", () => {
    const data = ideaForm(); data.append("references", "https://example.com/image.png");
    expect(() => parseCustomIdea(data)).toThrow();
  });
});
