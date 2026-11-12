"use client";

import { ChevronDown, Plus, Save, Tags } from "lucide-react";
import { useActionState, useState } from "react";
import { parseCategoryName } from "@/domain/catalog/category-name";
import type { CategoryChange, ManagedCategory } from "@/domain/catalog/category-changes";
import { saveProductCategories, type CategoryFormState } from "./category-actions";

type Draft = CategoryChange & { key: string; productCount: number };
const toDraft = (category: ManagedCategory): Draft => ({ ...category, key: category.id, originalName: category.name, originalIsActive: category.isActive });
const inputClass = "h-11 w-full rounded-xl border border-line bg-surface px-3 text-sm text-ink outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-100 disabled:opacity-50";

export function CategoryManager({ categories }: { categories: ManagedCategory[] }) {
  const [drafts, setDrafts] = useState(() => categories.map(toDraft));
  const [newName, setNewName] = useState("");
  const [error, setError] = useState("");
  const [dirty, setDirty] = useState(false);
  const [state, action, pending] = useActionState(async (previous: CategoryFormState, form: FormData) => {
    const changes: CategoryChange[] = drafts.map(category => ({ id: category.id, name: category.name, isActive: category.isActive, originalName: category.originalName, originalIsActive: category.originalIsActive }));
    // Saving also includes a typed new category even if Add was not clicked.
    if (newName.trim()) changes.push({ name: newName, isActive: true });
    form.set("categories", JSON.stringify(changes));
    const result = await saveProductCategories(previous, form);
    if (result.status === "success" && result.categories) {
      setDrafts(result.categories.map(toDraft));
      setNewName("");
      setDirty(false);
      setError("");
    }
    return result;
  }, {} as CategoryFormState);

  function addCategory() {
    const parsed = parseCategoryName(newName);
    if (!parsed) { setError("Escribe un nombre de categoría de hasta 80 caracteres."); return; }
    if (drafts.some(category => parseCategoryName(category.name)?.nameKey === parsed.nameKey)) {
      setError("Ya existe una categoría con ese nombre."); return;
    }
    setDrafts(current => [...current, { key: crypto.randomUUID(), name: parsed.name, isActive: true, productCount: 0 }]);
    setNewName(""); setDirty(true); setError("");
  }

  function changeCategory(key: string, change: Partial<CategoryChange>) {
    setDrafts(current => current.map(category => category.key === key ? { ...category, ...change } : category));
    setDirty(true); setError("");
  }

  return (
    <details id="categorias" className="surface-card group/categories scroll-mt-6 overflow-hidden">
      <summary className="flex min-h-16 cursor-pointer list-none items-center gap-3 px-6 py-4 outline-none transition hover:bg-brand-50/40 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500 md:px-8 [&::-webkit-details-marker]:hidden">
        <Tags aria-hidden="true" className="size-5 shrink-0 text-brand-700" />
        <h3 className="min-w-0 flex-1 text-base font-semibold text-ink">Categorías de productos</h3>
        <span className="rounded-full bg-brand-50 px-2.5 py-1 text-xs font-semibold text-brand-700">{drafts.length}</span>
        {dirty || newName.trim() ? <span className="size-2 shrink-0 rounded-full bg-orange-500" aria-label="Cambios sin guardar" /> : null}
        <ChevronDown aria-hidden="true" className="size-4 shrink-0 text-muted transition-transform group-open/categories:rotate-180" />
      </summary>
      <form action={action} onInvalidCapture={event => { const details = (event.target as HTMLElement).closest("details"); if (details) details.open = true; }}>
        <p className="border-t border-line px-6 py-3 text-xs leading-5 text-muted md:px-8">Edita nombres y estados, y guarda todo al terminar. Desactivar evita nuevas asignaciones; los productos existentes conservan su categoría.</p>
        <div className="flex flex-wrap items-end gap-3 border-b border-line bg-brand-50/40 px-6 py-4 md:px-8">
          <label className="min-w-0 flex-1 basis-48"><span className="mb-2 block text-sm font-semibold text-ink">Nueva categoría</span><input name="newCategory" value={newName} onChange={event => { setNewName(event.target.value); setError(""); }} aria-label="Nueva categoría" maxLength={80} placeholder="Ej. Accesorios para escritorio" disabled={pending} className={inputClass} /></label>
          <button type="button" onClick={addCategory} disabled={pending} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-line px-4 text-sm font-semibold text-brand-800 transition hover:bg-brand-50 disabled:opacity-50"><Plus aria-hidden="true" className="size-4" />Agregar categoría</button>
        </div>
        <div className="grid items-start gap-x-8 px-6 md:grid-cols-2 md:px-8">
          {drafts.map(category => (
            <div key={category.key} className="flex min-w-0 items-center gap-2 border-b border-line py-2">
                <label className="min-w-0 flex-1"><span className="sr-only">Nombre de categoría: {category.originalName ?? category.name}</span><input aria-label={`Nombre de categoría: ${category.originalName ?? category.name}`} value={category.name} onChange={event => changeCategory(category.key, { name: event.target.value })} required maxLength={80} disabled={pending} className={inputClass} /></label>
                 <span className="shrink-0 text-xs text-muted">{category.productCount} {category.productCount === 1 ? "producto" : "productos"}</span>
                <button type="button" role="switch" aria-checked={category.isActive} onClick={() => changeCategory(category.key, { isActive: !category.isActive })} disabled={pending} aria-label={`Disponibilidad de categoría: ${category.name}`} title={category.isActive ? "Desactivar categoría" : "Reactivar categoría"} className="inline-flex size-11 shrink-0 items-center justify-center rounded-lg transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50">
                  <span aria-hidden="true" className={`relative h-5 w-9 rounded-full border transition-colors ${category.isActive ? "border-emerald-600 bg-emerald-100" : "border-slate-400 bg-slate-100"}`}><span className={`absolute left-0.5 top-0.5 size-3.5 rounded-full transition-transform motion-reduce:transition-none ${category.isActive ? "translate-x-4 bg-emerald-700" : "translate-x-0 bg-slate-500"}`} /></span>
                </button>
            </div>
          ))}
        </div>
        {!drafts.length ? <p className="px-6 py-6 text-sm text-muted">Aún no hay categorías. Agrega la primera para clasificar tus productos.</p> : null}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-6 py-4 md:px-8">
          <div aria-live="polite" className="min-w-0 flex-1 text-sm">
            {error || (state.status === "error" && state.message) ? <p role="alert" className="text-red-700">{error || state.message}</p> : dirty || newName.trim() ? <p className="text-muted">Tienes cambios sin guardar.</p> : state.message ? <p role="status" className="text-emerald-700">{state.message}</p> : <p className="text-xs text-muted">Los cambios se aplican juntos al guardar.</p>}
          </div>
          <button type="submit" disabled={pending || (!dirty && !newName.trim())} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-brand-950 px-5 text-sm font-semibold text-white transition hover:bg-brand-800 disabled:opacity-50"><Save aria-hidden="true" className="size-4" />{pending ? "Guardando…" : "Guardar cambios"}</button>
        </div>
      </form>
    </details>
  );
}
