import { describe, expect, it } from "vitest";
import { formNumber, formText, formUuid, optionalFormText } from "./form-values";

describe("operational form values", () => {
  it("requires a valid UUID idempotency key", () => {
    const data = new FormData();
    data.set("requestId", "not-a-uuid");
    expect(() => formUuid(data, "requestId")).toThrow("UUID");
    data.set("requestId", "00000000-0000-4000-8000-00000000000A");
    expect(formUuid(data, "requestId")).toBe("00000000-0000-4000-8000-00000000000a");
  });
  it("rejects unsafe integer quantities", () => {
    const data = new FormData(); data.set("quantity", "9007199254740992");
    expect(() => formNumber(data, "quantity", { integer: true })).toThrow("integer");
  });
  it("normalizes required and optional text", () => {
    const data = new FormData();
    data.set("name", "  Producto  ");
    data.set("notes", "   ");

    expect(formText(data, "name")).toBe("Producto");
    expect(optionalFormText(data, "notes")).toBeNull();
  });

  it("enforces positive integer quantities", () => {
    const data = new FormData();
    data.set("quantity", "2");
    expect(formNumber(data, "quantity", { integer: true, positive: true })).toBe(2);

    data.set("quantity", "0");
    expect(() =>
      formNumber(data, "quantity", { integer: true, positive: true }),
    ).toThrow(/outside/);
  });

  it("limits decimal precision when requested", () => {
    const data = new FormData();
    for (const [raw, expected] of [
      ["2", 2],
      ["2.5", 2.5],
      ["2.50", 2.5],
    ] as const) {
      data.set("reorderPoint", raw);
      expect(
        formNumber(data, "reorderPoint", { decimalPlaces: 2 }),
      ).toBe(expected);
    }

    data.set("reorderPoint", "2.555");
    expect(() =>
      formNumber(data, "reorderPoint", { decimalPlaces: 2 }),
    ).toThrow(/at most 2 decimal places/);
  });

  it("rejects empty numeric values", () => {
    const data = new FormData();
    data.set("quantity", "");
    expect(() => formNumber(data, "quantity")).toThrow(/numeric/);
  });
});
