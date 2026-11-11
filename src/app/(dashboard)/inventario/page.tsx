import type { Metadata } from "next";
import { getPrisma } from "@/db/client";
import { requirePrimaryBusiness } from "@/db/primary-business";
import { formatMoney } from "@/domain/operations/format";
import { requireAuthenticatedUser } from "@/lib/auth/require-authenticated-user";
import { addInventoryMovement, createMaterial } from "./actions";
import { FormField } from "../_components/form-field";
import { SubmitButton } from "../_components/submit-button";
import { getInventoryLevels } from "@/db/inventory-levels";

export const metadata: Metadata = { title: "Inventario" };
const input = "h-12 w-full rounded-xl border border-line bg-surface px-3 text-base font-normal text-ink";
const unitLabels = { GRAM: "g", KILOGRAM: "kg", MILLILITER: "ml", UNIT: "u" } as const;

export default async function InventoryPage() {
  await requireAuthenticatedUser();
  const business = await requirePrimaryBusiness();
  const prisma = getPrisma();
  const [materials, technologies, levels] = await Promise.all([
    prisma.material.findMany({
      where: { businessId: business.id, isActive: true },
      orderBy: { name: "asc" },
    }),
    prisma.technologyProfile.findMany({ where: { isActive: true }, orderBy: { name: "asc" } }),
    getInventoryLevels(business.id),
  ]);
  const levelsById = new Map(levels.map(level => [level.id, level]));

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-5 py-8 md:px-8 lg:px-10 lg:py-10">
      <header><p className="section-kicker">Control de materiales</p><h2 className="mt-2 text-3xl font-semibold">Inventario</h2></header>
      <div className="grid gap-6 xl:grid-cols-2">
        <section className="surface-card p-6">
          <h3 className="section-title">Nuevo material</h3>
          <form action={createMaterial} className="mt-5 grid gap-3 sm:grid-cols-2">
            <FormField label="Nombre del material"><input name="name" required maxLength={120} placeholder="Ej. PLA blanco" className={input} /></FormField>
            <FormField label="Categoría"><input name="category" required maxLength={80} placeholder="PLA, resina…" className={input} /></FormField>
            <FormField label="Marca (opcional)"><input name="brand" maxLength={100} className={input} /></FormField>
            <FormField label="Color (opcional)"><input name="color" maxLength={80} className={input} /></FormField>
            <FormField label="Tecnología"><select name="technologyProfileId" className={input} defaultValue="">
              <option value="">Sin tecnología</option>{technologies.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select></FormField>
            <FormField label="Unidad de medida"><select name="unit" className={input} defaultValue="GRAM"><option value="GRAM">Gramos</option><option value="KILOGRAM">Kilogramos</option><option value="MILLILITER">Mililitros</option><option value="UNIT">Unidades</option></select></FormField>
            <FormField label={`Costo por unidad (${business.currencyCode})`}><input name="unitCost" type="number" inputMode="decimal" min="0" step="0.000001" required className={input} /></FormField>
            <FormField label="Avisar al llegar a (unidades)"><input name="reorderPoint" type="number" inputMode="decimal" min="0" step="0.01" required className={input} /></FormField>
            <div className="sm:col-span-2"><SubmitButton>Guardar material</SubmitButton></div>
          </form>
        </section>
        <section className="surface-card p-6">
          <h3 className="section-title">Registrar movimiento</h3>
          <form action={addInventoryMovement} className="mt-5 grid gap-3 sm:grid-cols-2">
            <FormField label="Material" className="sm:col-span-2"><select name="materialId" required className={input} defaultValue=""><option value="" disabled>Selecciona material</option>{materials.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select></FormField>
            <FormField label="Tipo de movimiento"><select name="type" className={input} defaultValue="PURCHASE"><option value="PURCHASE">Compra</option><option value="CONSUMPTION">Consumo</option><option value="WASTE">Desperdicio</option><option value="RETURN">Devolución</option><option value="ADJUSTMENT">Ajuste positivo</option></select></FormField>
            <FormField label="Cantidad en la unidad del material"><input name="quantity" type="number" inputMode="decimal" min="0.001" step="0.001" required className={input} /></FormField>
            <FormField label={`Costo unitario de compra (${business.currencyCode})`}><input name="unitCost" type="number" inputMode="decimal" min="0" step="0.000001" required className={input} /></FormField>
            <FormField label="Nota (opcional)"><input name="note" maxLength={500} className={input} /></FormField>
            <div className="sm:col-span-2"><SubmitButton disabled={!materials.length}>Registrar movimiento</SubmitButton></div>
          </form>
        </section>
      </div>
      <section className="surface-card overflow-hidden">
        <div className="border-b border-line px-6 py-5"><h3 className="section-title">Existencias</h3></div>
        {materials.length ? <div className="divide-y divide-line">{materials.map((material) => {
          const level = levelsById.get(material.id);
          const stock = Number(level?.stock ?? 0);
          const low = level?.low ?? true;
          return <article key={material.id} className="grid gap-3 px-6 py-5 md:grid-cols-[1fr_auto_auto] md:items-center">
            <div><h4 className="font-semibold">{material.name}</h4><p className="mt-1 text-xs text-muted">{[material.brand, material.color, material.category].filter(Boolean).join(" · ")}</p></div>
            <div className="text-right"><p className={`text-lg font-bold ${low ? "text-red-600" : "text-ink"}`}>{stock.toFixed(3)} {unitLabels[material.unit]}</p><p className="text-xs text-muted">Reposición: {Number(material.reorderPoint).toFixed(2)} {unitLabels[material.unit]}</p></div>
            <p className="text-sm font-semibold text-brand-800">{formatMoney(material.unitCost.toString(), business.currencyCode)}/{unitLabels[material.unit]}</p>
          </article>;
        })}</div> : <p className="px-6 py-12 text-center text-sm text-muted">Registra tu primer material.</p>}
      </section>
    </div>
  );
}
