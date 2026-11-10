import type { Metadata } from "next";
import { getPrisma } from "@/db/client";
import { requirePrimaryBusiness } from "@/db/primary-business";
import { formatMoney } from "@/domain/operations/format";
import { requireAuthenticatedUser } from "@/lib/auth/require-authenticated-user";
import { addInventoryMovement, createMaterial } from "./actions";

export const metadata: Metadata = { title: "Inventario" };
const input = "h-10 rounded-lg border border-line bg-surface px-3 text-sm text-ink";
const unitLabels = { GRAM: "g", KILOGRAM: "kg", MILLILITER: "ml", UNIT: "u" } as const;

export default async function InventoryPage() {
  await requireAuthenticatedUser();
  const business = await requirePrimaryBusiness();
  const prisma = getPrisma();
  const [materials, technologies] = await Promise.all([
    prisma.material.findMany({
      where: { businessId: business.id, isActive: true },
      include: { inventoryMovements: { orderBy: { occurredAt: "desc" }, take: 5 } },
      orderBy: { name: "asc" },
    }),
    prisma.technologyProfile.findMany({ where: { isActive: true }, orderBy: { name: "asc" } }),
  ]);

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-5 py-8 md:px-8 lg:px-10 lg:py-10">
      <header><p className="section-kicker">Control de materiales</p><h2 className="mt-2 text-3xl font-semibold">Inventario</h2></header>
      <div className="grid gap-6 xl:grid-cols-2">
        <section className="surface-card p-6">
          <h3 className="section-title">Nuevo material</h3>
          <form action={createMaterial} className="mt-5 grid gap-3 sm:grid-cols-2">
            <input name="name" required maxLength={120} placeholder="Material" className={input} />
            <input name="category" required maxLength={80} placeholder="Categoría (PLA, resina…)" className={input} />
            <input name="brand" maxLength={100} placeholder="Marca" className={input} />
            <input name="color" maxLength={80} placeholder="Color" className={input} />
            <select name="technologyProfileId" className={input} defaultValue="">
              <option value="">Sin tecnología</option>{technologies.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
            <select name="unit" className={input} defaultValue="GRAM"><option value="GRAM">Gramos</option><option value="KILOGRAM">Kilogramos</option><option value="MILLILITER">Mililitros</option><option value="UNIT">Unidades</option></select>
            <input name="unitCost" type="number" min="0" step="0.000001" required placeholder="Costo por unidad" className={input} />
            <input name="reorderPoint" type="number" min="0" step="0.01" required placeholder="Punto de reposición" className={input} />
            <button className="rounded-lg bg-brand-950 px-4 py-2.5 text-sm font-bold text-white sm:col-span-2">Guardar material</button>
          </form>
        </section>
        <section className="surface-card p-6">
          <h3 className="section-title">Registrar movimiento</h3>
          <form action={addInventoryMovement} className="mt-5 grid gap-3 sm:grid-cols-2">
            <select name="materialId" required className={`${input} sm:col-span-2`} defaultValue=""><option value="" disabled>Selecciona material</option>{materials.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select>
            <select name="type" className={input} defaultValue="PURCHASE"><option value="PURCHASE">Compra</option><option value="CONSUMPTION">Consumo</option><option value="WASTE">Desperdicio</option><option value="RETURN">Devolución</option><option value="ADJUSTMENT">Ajuste positivo</option></select>
            <input name="quantity" type="number" min="0.001" step="0.001" required placeholder="Cantidad" className={input} />
            <input name="unitCost" type="number" min="0" step="0.000001" required placeholder="Costo unitario de compra" className={input} />
            <input name="note" maxLength={500} placeholder="Nota" className={input} />
            <button disabled={!materials.length} className="rounded-lg bg-brand-950 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-40 sm:col-span-2">Registrar movimiento</button>
          </form>
        </section>
      </div>
      <section className="surface-card overflow-hidden">
        <div className="border-b border-line px-6 py-5"><h3 className="section-title">Existencias</h3></div>
        {materials.length ? <div className="divide-y divide-line">{materials.map((material) => {
          const stock = material.inventoryMovements.reduce((sum, movement) => sum + Number(movement.quantityDelta), 0);
          const low = stock <= Number(material.reorderPoint);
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
