import { describe, expect, it } from "vitest";
import { ProductionStatus } from "@/generated/prisma/enums";
import { assertProductionTransition, nextProductionStatuses } from "./production-transitions";

describe("production transition contract", () => {
  it.each(Object.values(ProductionStatus))("accepts an identical %s retry", status => {
    expect(() => assertProductionTransition(status, status)).not.toThrow();
  });
  it.each(["COMPLETED", "FAILED", "CANCELLED"] as const)("makes %s terminal", status => {
    expect(nextProductionStatuses(status)).toEqual([]);
    for (const target of Object.values(ProductionStatus).filter(target => target !== status)) {
      expect(() => assertProductionTransition(status, target)).toThrow();
    }
  });
  it("requires starting a queued job before completing it", () => {
    expect(() => assertProductionTransition("QUEUED", "COMPLETED")).toThrow();
    expect(() => assertProductionTransition("QUEUED", "PRINTING")).not.toThrow();
    expect(() => assertProductionTransition("PRINTING", "COMPLETED")).not.toThrow();
  });
});
