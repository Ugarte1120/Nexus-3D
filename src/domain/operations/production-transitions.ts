import type { ProductionStatus } from "@/generated/prisma/enums";

const transitions: Record<ProductionStatus, readonly ProductionStatus[]> = {
  QUEUED: ["PRINTING", "CANCELLED"],
  PRINTING: ["PAUSED", "COMPLETED", "FAILED", "CANCELLED"],
  PAUSED: ["PRINTING", "FAILED", "CANCELLED"],
  COMPLETED: [],
  FAILED: [],
  CANCELLED: [],
};

export function nextProductionStatuses(status: ProductionStatus) {
  return transitions[status];
}

export function assertProductionTransition(from: ProductionStatus, to: ProductionStatus) {
  if (from !== to && !transitions[from].includes(to)) {
    throw new Error("La transición de producción no está permitida. Los trabajos finalizados no pueden reabrirse.");
  }
}
