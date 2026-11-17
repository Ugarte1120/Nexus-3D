"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Calculator, Plus, RotateCcw, Trash2 } from "lucide-react";
import { formatMoney } from "@/domain/operations/format";
import { estimatePrice, type CalculatorData, type EstimateInput } from "@/domain/pricing/estimate";
import { calculatorProductValues, serializeCalculatorDraft } from "@/domain/pricing/calculator-draft";
import { useCalculatorDraft } from "./use-calculator-draft";
import { MachineTimeField } from "../_components/machine-time-field";
import { ManualPriceField } from "../_components/manual-price-field";
import { parseManualPrice } from "@/domain/pricing/price-selection";

const field = "mt-2 h-11 w-full rounded-xl border border-line bg-surface px-3 text-sm transition focus:border-brand-500";
const units = { GRAM: "g", KILOGRAM: "g", MILLILITER: "ml", UNIT: "unidades" };
type Settings = Omit<EstimateInput, "materials">;

export function CalculatorForm({ storageKey, ...data }: CalculatorData & { storageKey: string }) {
  const router = useRouter();
  const draft = useCalculatorDraft(data, storageKey);
  const [transferError, setTransferError] = useState("");
  const settings = draft.input;
  const rows = settings.materials;
  const result = estimatePrice(data, settings);
  let manualPriceCents: number | null = null;
  let priceError = "";
  try { manualPriceCents = parseManualPrice(settings.manualPrice ?? ""); } catch { priceError = "Usa un precio mayor que cero, con hasta dos decimales y menor a 10 000 millones."; }
  const sellingPriceCents = manualPriceCents ?? (result.status === "ready" ? result.breakdown.suggestedPriceCents : null);
  const money = (cents: number) => formatMoney(cents / 100, data.business.currencyCode);
  function updateSetting(name: keyof Settings, value: string) {
    draft.update({ ...settings, [name]: value });
    setTransferError("");
  }
  function updateRow(index: number, patch: Partial<EstimateInput["materials"][number]>) {
    draft.update({ ...settings, materials: rows.map((row, itemIndex) => itemIndex === index ? { ...row, ...patch } : row) });
    setTransferError("");
  }
  function createProduct() {
    if (priceError) { setTransferError(priceError); return; }
    if (!calculatorProductValues(settings, data)) { setTransferError("Para crear un producto, usa minutos enteros, cantidades de hasta tres decimales e importes y porcentajes de hasta dos decimales."); return; }
    try {
      sessionStorage.setItem(`${storageKey}:product`, serializeCalculatorDraft(settings, data));
      router.push("/catalogo/nuevo?desde=calculadora");
    } catch { setTransferError("No se pudo transferir el cálculo. Permite el almacenamiento del navegador e inténtalo de nuevo."); }
  }
  const numericFields: Array<{ name: Exclude<keyof Settings, "printerId" | "machineTimeUnit" | "manualPrice">; label: string; step: string; min?: string; max?: string }> = [
    { name: "laborMinutes", label: "Trabajo manual (minutos)", step: "1" },
    { name: "additionalCost", label: `Costos adicionales (${data.business.currencyCode})`, step: "0.01" },
    { name: "failureRatePercent", label: "Reserva por fallos (%)", step: "0.01", max: "99.99" },
    { name: "commissionPercent", label: "Comisión de venta (%)", step: "0.01", max: "99.99" },
    { name: "marginPercent", label: "Margen objetivo (%)", step: "0.01", max: "99.99" },
  ];
  return <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(300px,380px)]">
    <div className="sticky top-[4.25rem] z-20 -mx-1 flex items-center justify-between gap-3 rounded-2xl border border-line bg-surface/95 px-4 py-3 shadow-sm backdrop-blur-xl xl:hidden">
      <div><p className="text-xs text-muted">{settings.manualPrice ? "Precio personalizado por unidad" : "Precio sugerido por unidad"}</p><p className="mt-1 text-xl font-bold text-brand-800">{!priceError && sellingPriceCents !== null ? money(sellingPriceCents) : "Completa los datos"}</p></div>
      <a href="#resultado-calculo" className="inline-flex min-h-11 items-center rounded-xl bg-brand-50 px-3 text-xs font-semibold text-brand-800">Ver desglose ↓</a>
    </div>
    <form onSubmit={event => event.preventDefault()} className="space-y-6" onInvalidCapture={event => { const details = (event.target as HTMLElement).closest("details"); if (details) details.open = true; }}>
      <p role="status" className="text-sm text-muted">{draft.notice}</p>
      <fieldset disabled={!draft.ready} className="min-w-0 space-y-6">
      <section className="surface-card space-y-5 p-6">
        <div><h2 className="section-title">Materiales por unidad</h2><p className="mt-2 text-sm leading-6 text-muted">Indica lo que consume una pieza. Los materiales registrados en kilogramos se capturan aquí en gramos.</p></div>
        {rows.map((row, index) => {
          const material = data.materials.find(item => item.id === row.materialId);
          return <div key={index} className="grid gap-3 rounded-xl border border-line bg-canvas p-4 sm:grid-cols-[minmax(0,1fr)_130px_auto] sm:items-end">
            <label className="text-sm font-semibold">Material {index + 1}<select value={row.materialId} onChange={event => updateRow(index, { materialId: event.target.value })} className={field}>{data.materials.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
            <label className="text-sm font-semibold">Cantidad ({material ? units[material.unit] : "unidades"})<input type="number" min="0.001" step="0.001" value={row.quantity} onChange={event => updateRow(index, { quantity: event.target.value })} className={field} /></label>
            <button type="button" aria-label={`Quitar material ${index + 1}`} title="Quitar material" disabled={rows.length === 1} onClick={() => draft.update({ ...settings, materials: rows.filter((_, itemIndex) => itemIndex !== index) })} className="inline-flex min-h-11 items-center justify-center rounded-xl border border-red-200 px-3 text-red-700 transition enabled:hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40"><Trash2 aria-hidden="true" className="size-4" /></button>
          </div>;
        })}
        <button type="button" onClick={() => draft.update({ ...settings, materials: [...rows, { materialId: data.materials[0]?.id ?? "", quantity: "" }] })} className="inline-flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm font-semibold text-brand-700 hover:bg-brand-50"><Plus aria-hidden="true" className="size-4" />Agregar material</button>
      </section>
      <section className="surface-card space-y-5 p-6">
        <div><h2 className="section-title">Impresión y rentabilidad</h2><p className="mt-2 text-sm leading-6 text-muted">Se aplican los costos de máquina, electricidad y trabajo configurados en tu taller. El margen es un porcentaje del precio final, no un recargo sobre el costo.</p></div>
        <label className="block text-sm font-semibold">Impresora<select value={settings.printerId} onChange={event => updateSetting("printerId", event.target.value)} className={field}>{data.printers.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
        <MachineTimeField minutes={settings.machineMinutes} unit={settings.machineTimeUnit ?? "minutes"} min={1} className={field} onChange={(machineMinutes, machineTimeUnit) => { draft.update({ ...settings, machineMinutes, machineTimeUnit }); setTransferError(""); }} />
        <div className="grid gap-5 sm:grid-cols-2">{numericFields.filter(item => ["machineMinutes", "laborMinutes", "marginPercent"].includes(item.name)).map(item => <label key={item.name} className="text-sm font-semibold">{item.label}<input type="number" inputMode={item.step === "1" ? "numeric" : "decimal"} min={item.min ?? "0"} max={item.max} step={item.step} value={settings[item.name]} onChange={event => updateSetting(item.name, event.target.value)} className={field} /></label>)}</div>
        <details className="rounded-xl border border-line p-4"><summary className="cursor-pointer text-sm font-semibold text-brand-800">Ajustes avanzados de costo</summary><p className="mt-2 text-xs leading-5 text-muted">Costos adicionales, reserva por fallos y comisión. Se aplican también cuando esta sección está cerrada.</p><div className="mt-4 grid gap-5 sm:grid-cols-2">{numericFields.filter(item => !["machineMinutes", "laborMinutes", "marginPercent"].includes(item.name)).map(item => <label key={item.name} className="text-sm font-semibold">{item.label}<input type="number" inputMode="decimal" min="0" max={item.max} step={item.step} value={settings[item.name]} onChange={event => updateSetting(item.name, event.target.value)} className={field} /></label>)}</div></details>
        <button type="button" onClick={() => { draft.clear(); setTransferError(""); }} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-line px-4 text-sm font-semibold text-brand-800 hover:bg-brand-50"><RotateCcw aria-hidden="true" className="size-4" />Limpiar cálculo</button>
      </section>
      </fieldset>
    </form>
    <aside id="resultado-calculo" aria-label="Resultado del cálculo" className="surface-card scroll-mt-44 overflow-hidden xl:sticky xl:top-6">
      <div className="border-b border-brand-100 bg-brand-50 p-6"><Calculator aria-hidden="true" className="size-6 text-brand-700" /><h2 className="section-title mt-3">Precio sugerido por unidad</h2><p className="mt-2 text-xs leading-5 text-muted">Se actualiza mientras ajustas los datos.</p></div>
      <div aria-live="polite" aria-atomic="true" className="p-6">
        {result.status === "ready" ? <>
          <p className="text-3xl font-bold tracking-tight text-brand-800">{money(result.breakdown.suggestedPriceCents)}</p>
          <p className="mt-2 text-xs text-muted">Moneda: {data.business.currencyCode}</p>
          <ManualPriceField value={settings.manualPrice ?? ""} onChange={value => updateSetting("manualPrice", value)} currency={data.business.currencyCode} className={field} disabled={!draft.ready} />
          {priceError ? <p role="alert" className="mt-3 text-sm text-red-700">{priceError}</p> : manualPriceCents !== null && <p className="mt-3 text-sm font-semibold">Precio de venta: {money(manualPriceCents)}</p>}
          <dl className="mt-6 space-y-3">{([
            ["Materiales", result.breakdown.materialCostCents], ["Máquina", result.breakdown.machineCostCents],
            ["Electricidad", result.breakdown.electricityCostCents], ["Trabajo manual", result.breakdown.laborCostCents],
            ["Adicionales", result.breakdown.additionalCostCents], ["Reserva por fallos", result.breakdown.failureReserveCents],
            ["Costo de producción", result.breakdown.productionCostCents], ["Comisión de venta", result.breakdown.salesCommissionCents],
            ["Utilidad estimada", result.breakdown.profitCents],
          ] as const).map(([label, amount]) => <div key={label} className={`flex items-baseline justify-between gap-4 text-sm ${label === "Costo de producción" ? "border-t border-line pt-3 font-semibold text-ink" : "text-muted"}`}><dt>{label}</dt><dd className="shrink-0 font-semibold text-ink">{money(amount)}</dd></div>)}</dl>
        </> : <p className={`rounded-xl p-4 text-sm leading-6 ${result.status === "error" ? "border border-red-200 bg-red-50 text-red-700" : "bg-canvas text-muted"}`}>{result.message}</p>}
      </div>
      <div className="space-y-3 border-t border-line px-6 py-4"><button type="button" onClick={createProduct} disabled={!draft.ready || result.status !== "ready"} className="min-h-12 w-full rounded-xl bg-brand-950 px-4 py-3 text-sm font-semibold text-white disabled:opacity-50">Crear producto con este cálculo</button>{transferError && <p role="alert" className="text-sm text-red-700">{transferError}</p>}<p className="text-xs leading-5 text-muted">Abrirás un producto nuevo con estos datos, sin guardarlo ni publicarlo todavía. La simulación no descuenta inventario ni crea cotizaciones.</p></div>
    </aside>
  </div>;
}
