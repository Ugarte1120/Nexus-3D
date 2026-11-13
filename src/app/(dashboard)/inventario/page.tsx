import type { Metadata } from "next";
import Link from "next/link";
import { getPrisma } from "@/db/client";
import { requirePrimaryBusiness } from "@/db/primary-business";
import { formatMoney } from "@/domain/operations/format";
import { requireAuthenticatedUser } from "@/lib/auth/require-authenticated-user";
import { InventoryMovementForm, MaterialForm } from "./inventory-forms";
import { getInventoryLevels } from "@/db/inventory-levels";
import { InventoryWorkspace } from "./inventory-workspace";

export const metadata: Metadata = { title: "Inventario" };
const unitLabels = { GRAM: "g", KILOGRAM: "kg", MILLILITER: "ml", UNIT: "u" } as const;

export default async function InventoryPage({ searchParams }: { searchParams?: Promise<{ stock?: string }> } = {}) {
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
  const lowStockOnly = (await searchParams)?.stock === "bajo";
  const lowCount = materials.filter(material => levelsById.get(material.id)?.low ?? true).length;
  const visible = materials.filter(material => !lowStockOnly || (levelsById.get(material.id)?.low ?? true))
    .sort((a, b) => Number(levelsById.get(b.id)?.low ?? true) - Number(levelsById.get(a.id)?.low ?? true));

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-5 py-8 md:px-8 lg:px-10 lg:py-10">
      <header><p className="section-kicker">Control de materiales</p><h1 className="mt-2 text-3xl font-semibold">Inventario</h1><p className="mt-2 text-sm text-muted">Consulta tus existencias y abre un formulario solo cuando necesites registrar un cambio.</p></header>
      <div role="status" className={`rounded-2xl border p-4 text-sm ${lowCount ? "border-amber-200 bg-amber-50 text-amber-900" : "border-line bg-surface text-muted"}`}>
        {materials.length ? <><strong>{lowCount ? `${lowCount} ${lowCount === 1 ? "material requiere" : "materiales requieren"} reposición.` : "Todos los materiales están por encima de su mínimo."}</strong><span className="mt-1 block">{materials.length} materiales activos. Las existencias se muestran en la unidad de cada material.</span></> : "Aún no hay materiales. Abre «Nuevo material» para registrar el primero."}
      </div>
      <InventoryWorkspace
        materialForm={<MaterialForm currency={business.currencyCode} technologies={technologies.map(item => ({ id: item.id, name: item.name }))} />}
        movementForm={<InventoryMovementForm currency={business.currencyCode} materials={materials.map(item => ({ id: item.id, name: item.name, unit: item.unit, stock: levelsById.get(item.id)?.stock ?? "0" }))} />}
      >
      <section id="existencias" aria-labelledby="stock-title" className="surface-card scroll-mt-24 overflow-hidden">
        <div className="space-y-3 border-b border-line px-6 py-5"><h2 id="stock-title" className="section-title">Existencias</h2><nav aria-label="Filtrar existencias" className="flex flex-wrap gap-2">{[{ href: "/inventario", label: `Todos · ${materials.length}`, selected: !lowStockOnly }, { href: "/inventario?stock=bajo", label: `Por reponer · ${lowCount}`, selected: lowStockOnly }].map(item => <Link key={item.href} href={item.href} aria-current={item.selected ? "page" : undefined} className={`inline-flex min-h-11 items-center rounded-xl px-4 text-sm font-semibold ${item.selected ? "bg-brand-950 text-white" : "border border-line text-brand-800"}`}>{item.label}</Link>)}</nav><p className="text-xs text-muted">{visible.length} de {materials.length} materiales · Los que requieren reposición aparecen primero.</p></div>
        {visible.length ? <div className="divide-y divide-line">{visible.map((material) => {
          const level = levelsById.get(material.id);
          const stock = Number(level?.stock ?? 0);
          const low = level?.low ?? true;
          return <article key={material.id} className="grid gap-3 px-6 py-5 md:grid-cols-[1fr_auto_auto] md:items-center">
            <div><div className="flex flex-wrap items-center gap-2"><h3 className="font-semibold">{material.name}</h3><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${low ? "bg-amber-50 text-amber-900" : "bg-emerald-50 text-emerald-700"}`}>{low ? "Por reponer" : "Sobre el mínimo"}</span></div><p className="mt-1 text-xs text-muted">{[material.brand, material.color, material.category].filter(Boolean).join(" · ")}</p></div>
            <div className="text-right"><p className={`text-lg font-bold ${low ? "text-red-600" : "text-ink"}`}>{stock.toFixed(3)} {unitLabels[material.unit]}</p><p className="text-xs text-muted">Reposición: {Number(material.reorderPoint).toFixed(2)} {unitLabels[material.unit]}</p></div>
            <p className="text-sm font-semibold text-brand-800">{formatMoney(material.unitCost.toString(), business.currencyCode)}/{unitLabels[material.unit]}</p>
          </article>;
        })}</div> : <p className="px-6 py-12 text-center text-sm text-muted">{materials.length ? "No hay materiales por reponer. Selecciona «Todos» para consultar las existencias." : "Registra tu primer material con el botón «Nuevo material»."}</p>}
      </section>
      </InventoryWorkspace>
    </div>
  );
}
