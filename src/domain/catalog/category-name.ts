export function parseCategoryName(value: unknown): { name: string; nameKey: string } | null {
  if (typeof value !== "string") return null;
  const name = value.replace(/\s+/g, " ").trim();
  if (!name || name.length > 80) return null;
  return { name, nameKey: name.toLowerCase() };
}
