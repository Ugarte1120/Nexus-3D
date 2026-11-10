import { describe, expect, it } from "vitest";
import {
  marginBasisPoints,
  nonNegativeDecimal,
  optionalPositiveInteger,
  requiredText,
} from "./validate-settings";

describe("workshop settings validation", () => {
  it("normalizes required text and enforces its limit", () => {
    expect(requiredText("  Nexus 3D  ", "Nombre", 20)).toEqual({
      success: true,
      data: "Nexus 3D",
    });
    expect(requiredText("123456", "Nombre", 5).success).toBe(false);
  });

  it("accepts zero but rejects negative monetary values", () => {
    expect(nonNegativeDecimal("0", "Costo").success).toBe(true);
    expect(nonNegativeDecimal("-0.01", "Costo").success).toBe(false);
  });

  it("requires printer power to be a positive integer when present", () => {
    expect(optionalPositiveInteger("350", "Potencia")).toEqual({
      success: true,
      data: 350,
    });
    expect(optionalPositiveInteger("1.5", "Potencia").success).toBe(false);
  });

  it("converts percentage margin to basis points", () => {
    expect(marginBasisPoints("30")).toEqual({
      success: true,
      data: 3000,
    });
    expect(marginBasisPoints("100").success).toBe(false);
  });
});
