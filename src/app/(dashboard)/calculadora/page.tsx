import type { Metadata } from "next";
import Link from "next/link";
import { getPrisma } from "@/db/client";
import { requireAdministrator } from "@/lib/auth/require-authenticated-user";
import { CalculatorForm } from "./calculator-form";
import { calculatorStorageKey } from "@/domain/pricing/calculator-draft";

export const metadata: Metadata = { title: "Calculadora" };

export default async function CalculatorPage() {
  const actor = await requireAdministrator();
  const prisma = getPrisma();
  const [business, materials, printers] = await Promise.all([
    prisma.business.findUnique({ where: { id: actor.businessId } }),
    prisma.material.findMany({ where: { businessId: actor.businessId, isActive: true }, orderBy: { name: "asc" } }),
    prisma.printer.findMany({ where: { businessId: actor.businessId }, orderBy: { name: "asc" } }),
  ]);
  return <div className="mx-auto max-w-7xl space-y-8 px-5 py-8 md:px-8 lg:px-10">
    <header><p className="section-kicker">Cotización rápida</p><h1 className="mt-2 text-3xl font-semibold">Calculadora</h1><p className="mt-3 max-w-2xl text-sm leading-6 text-muted">Calcula el costo real y el precio sugerido con los datos de tu taller. Retoma tu último cálculo en este navegador o úsalo para preparar un producto.</p></header>
    {!business || !materials.length || !printers.length ? <section className="surface-card space-y-4 p-6">
      <h2 className="section-title">Completa los datos para calcular</h2>
      <p className="text-sm leading-6 text-muted">Necesitas configurar tu taller y tener al menos una impresora y un material activo.</p>
      <div className="grid gap-3 sm:grid-cols-2">
        {(!business || !printers.length) && <Link href="/configuracion" className="inline-flex min-h-11 items-center justify-center rounded-xl bg-brand-700 px-4 py-3 text-sm font-semibold text-white">{!business ? "Configurar taller" : "Registrar impresora"}</Link>}
        {!materials.length && <Link href="/inventario" className="inline-flex min-h-11 items-center justify-center rounded-xl border border-brand-100 bg-brand-50 px-4 py-3 text-sm font-semibold text-brand-800">Agregar material activo</Link>}
      </div>
    </section> : <CalculatorForm
      key={calculatorStorageKey(business.id, actor.id)}
      storageKey={calculatorStorageKey(business.id, actor.id)}
      business={{ currencyCode: business.currencyCode, electricityRate: Number(business.electricityRate), laborHourlyCost: Number(business.laborHourlyCost), defaultMarginPercent: business.defaultMarginBasisPoints / 100 }}
      materials={materials.map(item => ({ id: item.id, name: item.name, unit: item.unit, unitCost: Number(item.unitCost) }))}
      printers={printers.map(item => ({ id: item.id, name: item.name, machineHourlyCost: Number(item.machineHourlyCost), powerWatts: item.powerWatts ?? 0 }))}
    />}
  </div>;
}
