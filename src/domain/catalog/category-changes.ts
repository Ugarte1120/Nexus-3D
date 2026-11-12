import { parseCategoryName } from "./category-name";

export type ManagedCategory = { id: string; name: string; isActive: boolean; productCount: number };
export type CategoryChange = {
  id?: string;
  name: string;
  isActive: boolean;
  originalName?: string;
  originalIsActive?: boolean;
};

export function parseCategoryChanges(value: unknown) {
  if (!Array.isArray(value) || !value.length || value.length > 1000) return null;
  const changes: Array<CategoryChange & { nameKey: string }> = [];
  const ids = new Set<string>();
  for (const row of value) {
    if (!row || typeof row !== "object") return null;
    const parsed = parseCategoryName(row.name);
    if (!parsed || typeof row.isActive !== "boolean") return null;
    if (row.id !== undefined) {
      if (typeof row.id !== "string" || !row.id || row.id.length > 80 || ids.has(row.id)) return null;
      if (typeof row.originalName !== "string" || typeof row.originalIsActive !== "boolean") return null;
      ids.add(row.id);
    }
    changes.push({ id: row.id, ...parsed, isActive: row.isActive, originalName: row.originalName, originalIsActive: row.originalIsActive });
  }
  return changes;
}
