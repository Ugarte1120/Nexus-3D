export type MachineTimeUnit = "minutes" | "hours";

export function isMachineTimeUnit(value: unknown): value is MachineTimeUnit {
  return value === "minutes" || value === "hours";
}

export function toMachineMinutes(value: string, unit: MachineTimeUnit): string {
  if (!value.trim()) return "";
  const amount = Number(value);
  return String(unit === "hours" ? Math.round(amount * 60) : amount);
}

export function parseManualPrice(value: string): number | null {
  if (!value.trim()) return null;
  if (!/^\d+(?:\.\d{1,2})?$/.test(value) || Number(value) <= 0 || Number(value) > 9_999_999_999.99) {
    throw new Error("El precio manual debe ser mayor que cero y tener hasta dos decimales.");
  }
  return Math.round(Number(value) * 100);
}
