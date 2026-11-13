"use client";

import { useActionState, useRef, useState } from "react";
import type { OperationState } from "@/domain/operations/status-actions";
import { FormField } from "../_components/form-field";
import { SubmitButton } from "../_components/submit-button";
import { submitInventoryMovement, submitMaterial } from "./form-actions";

const input = "h-12 w-full rounded-xl border border-line bg-surface px-3 text-base font-normal text-ink";
const unitLabels = { GRAM: "g", KILOGRAM: "kg", MILLILITER: "ml", UNIT: "u" } as const;
type Action = (previous: OperationState, data: FormData) => Promise<OperationState>;

function useInventoryForm<T extends Record<string, string>>(initial: T, submit: Action) {
  const [values, setValues] = useState(initial);
  const submitting = useRef(false);
  const [state, action, pending] = useActionState<OperationState, FormData>(async (previous, data) => {
    try {
      const result = await submit(previous, data);
      if (result.status === "success") setValues(initial);
      return result;
    } finally { submitting.current = false; }
  }, {});
  function field(name: keyof T) {
    return { name: String(name), value: values[name], onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setValues(current => ({ ...current, [name]: event.target.value })) };
  }
  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    if (pending || submitting.current) { event.preventDefault(); return; }
    submitting.current = true;
  }
  return { values, field, state, action, pending, onSubmit };
}

function Feedback({ state }: { state: OperationState }) {
  return <div aria-live="polite">{state.message && <p role={state.status === "error" ? "alert" : "status"} className={`rounded-xl border p-3 text-sm ${state.status === "error" ? "border-red-200 bg-red-50 text-red-700" : "border-emerald-200 bg-emerald-50 text-emerald-700"}`}>{state.message}</p>}</div>;
}

export function MaterialForm({ currency, technologies }: { currency: string; technologies: { id: string; name: string }[] }) {
  const form = useInventoryForm({ name: "", category: "", brand: "", color: "", technologyProfileId: "", unit: "GRAM", unitCost: "", reorderPoint: "" }, submitMaterial);
  const unit = unitLabels[form.values.unit as keyof typeof unitLabels];
  return <form action={form.action} onSubmit={form.onSubmit} className="mt-5 space-y-4">
    <fieldset disabled={form.pending} className="grid min-w-0 gap-3 sm:grid-cols-2">
      <FormField label="Nombre del material"><input {...form.field("name")} required maxLength={120} placeholder="Ej. PLA blanco" className={input} /></FormField>
      <FormField label="Categoría"><input {...form.field("category")} required maxLength={80} placeholder="PLA, resina…" className={input} /></FormField>
      <FormField label="Marca (opcional)"><input {...form.field("brand")} maxLength={100} className={input} /></FormField>
      <FormField label="Color (opcional)"><input {...form.field("color")} maxLength={80} className={input} /></FormField>
      <FormField label="Tecnología"><select {...form.field("technologyProfileId")} className={input}><option value="">Sin tecnología</option>{technologies.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></FormField>
      <FormField label="Unidad de medida"><select {...form.field("unit")} className={input}><option value="GRAM">Gramos</option><option value="KILOGRAM">Kilogramos</option><option value="MILLILITER">Mililitros</option><option value="UNIT">Unidades</option></select></FormField>
      <FormField label={`Costo por ${unit} (${currency})`}><input {...form.field("unitCost")} type="number" inputMode="decimal" min="0" step="0.000001" required className={input} /></FormField>
      <FormField label={`Avisar al llegar a (${unit})`}><input {...form.field("reorderPoint")} type="number" inputMode="decimal" min="0" step="0.01" required className={input} /></FormField>
      <div className="sm:col-span-2"><SubmitButton>Guardar material</SubmitButton></div>
    </fieldset>
    <Feedback state={form.state} />
  </form>;
}

export function InventoryMovementForm({ currency, materials }: { currency: string; materials: { id: string; name: string; unit: keyof typeof unitLabels; stock: string }[] }) {
  const form = useInventoryForm({ materialId: "", type: "PURCHASE", quantity: "", unitCost: "", note: "" }, submitInventoryMovement);
  const material = materials.find(item => item.id === form.values.materialId);
  const unit = material ? unitLabels[material.unit] : null;
  return <form action={form.action} onSubmit={form.onSubmit} className="mt-5 space-y-4">
    <fieldset disabled={form.pending} className="grid min-w-0 gap-3 sm:grid-cols-2">
      <FormField label="Material" className="sm:col-span-2"><select {...form.field("materialId")} required className={input}><option value="" disabled>Selecciona material</option>{materials.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></FormField>
      {material && <p role="status" className="text-sm text-muted sm:col-span-2">Existencia actual: {material.stock} {unit}</p>}
      <FormField label="Tipo de movimiento"><select {...form.field("type")} className={input}><option value="PURCHASE">Compra</option><option value="CONSUMPTION">Consumo</option><option value="WASTE">Desperdicio</option><option value="RETURN">Devolución</option><option value="ADJUSTMENT">Ajuste positivo</option></select></FormField>
      <FormField label={unit ? `Cantidad (${unit})` : "Cantidad en la unidad del material"}><input {...form.field("quantity")} type="number" inputMode="decimal" min="0.001" step="0.001" required className={input} /></FormField>
      {form.values.type === "PURCHASE" && <FormField label={`Costo de compra por ${unit ?? "unidad"} (${currency})`}><input {...form.field("unitCost")} type="number" inputMode="decimal" min="0" step="0.000001" required className={input} /></FormField>}
      <FormField label="Nota (opcional)"><input {...form.field("note")} maxLength={500} className={input} /></FormField>
      <p className="text-xs text-muted sm:col-span-2">{["CONSUMPTION", "WASTE"].includes(form.values.type) ? "Esta cantidad se descontará de las existencias." : "Esta cantidad se sumará a las existencias."}</p>
      <div className="sm:col-span-2"><SubmitButton disabled={!materials.length}>Registrar movimiento</SubmitButton></div>
    </fieldset>
    {!materials.length && <p className="text-sm text-muted">Guarda primero un material para registrar sus movimientos.</p>}
    <Feedback state={form.state} />
  </form>;
}
