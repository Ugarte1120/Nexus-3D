export type MaterialUnit = "GRAM" | "KILOGRAM" | "MILLILITER" | "UNIT";

export function toStoredMaterialQuantity(quantity: number, unit: MaterialUnit) {
  return unit === "KILOGRAM" ? quantity / 1000 : quantity;
}

export function toDisplayedMaterialQuantity(quantity: number, unit: MaterialUnit) {
  return unit === "KILOGRAM" ? quantity * 1000 : quantity;
}
