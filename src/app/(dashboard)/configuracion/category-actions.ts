"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { withBusinessTransaction } from "@/db/business-transaction";
import { parseCategoryChanges, type ManagedCategory } from "@/domain/catalog/category-changes";
import { requireAdministrator } from "@/lib/auth/require-authenticated-user";

export type CategoryFormState = { status?: "error" | "success"; message?: string; categories?: ManagedCategory[] };

export async function saveProductCategories(
  _previous: CategoryFormState,
  form: FormData,
): Promise<CategoryFormState> {
  const actor = await requireAdministrator();
  try {
    const raw = form.get("categories");
    const changes = typeof raw === "string" ? parseCategoryChanges(JSON.parse(raw)) : null;
    if (!changes) return { status: "error", message: "Revisa las categorías: cada nombre debe tener entre 1 y 80 caracteres." };
    const result = await withBusinessTransaction(actor.businessId, async tx => {
      const current = await tx.productCategory.findMany({ where: { businessId: actor.businessId } });
      const byId = new Map(current.map(category => [category.id, category]));
      for (const change of changes) {
        if (!change.id) continue;
        const category = byId.get(change.id);
        if (!category) return { status: "error" as const, message: "Una categoría ya no está disponible. Recarga la página." };
        if (category.name !== change.originalName || category.isActive !== change.originalIsActive) {
          return { status: "error" as const, message: "Las categorías cambiaron en otra sesión. Recarga la página antes de guardar." };
        }
      }
      const changedIds = new Set(changes.map(change => change.id));
      const finalNames = [...current.filter(category => !changedIds.has(category.id)).map(category => category.nameKey), ...changes.map(change => change.nameKey)];
      if (new Set(finalNames).size !== finalNames.length) {
        return { status: "error" as const, message: "Hay categorías con el mismo nombre. Revisa también las inactivas." };
      }
      // Vacate renamed keys first so swaps are atomic and keep product assignments.
      const reserved = new Set([...finalNames, ...current.map(category => category.nameKey)]);
      for (const change of changes) {
        if (!change.id || byId.get(change.id)!.name === change.name) continue;
        let temporary: string;
        do { temporary = `__category_${randomUUID()}`; } while (reserved.has(temporary));
        reserved.add(temporary);
        await tx.productCategory.update({ where: { id: change.id }, data: { name: temporary, nameKey: temporary } });
      }
      for (const change of changes) {
        const data = { name: change.name, nameKey: change.nameKey, isActive: change.isActive };
        if (change.id) await tx.productCategory.update({ where: { id: change.id }, data });
        else await tx.productCategory.create({ data: { businessId: actor.businessId, ...data } });
      }
      const saved = await tx.productCategory.findMany({ where: { businessId: actor.businessId }, orderBy: [{ isActive: "desc" }, { name: "asc" }], include: { _count: { select: { products: true } } } });
      return { status: "success" as const, message: "Todas las categorías se guardaron correctamente.", categories: saved.map(category => ({ id: category.id, name: category.name, isActive: category.isActive, productCount: category._count.products })) };
    });
    if (result.status === "success") {
      revalidatePath("/configuracion");
      revalidatePath("/catalogo", "layout");
      revalidatePath("/productos", "layout");
    }
    return result;
  } catch {
    return { status: "error", message: "No fue posible guardar las categorías. Revisa los datos e intenta nuevamente." };
  }
}
