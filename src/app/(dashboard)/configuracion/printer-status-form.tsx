"use client";

import { useActionState, useState } from "react";
import type { PrinterStatus } from "@/generated/prisma/enums";
import { updatePrinterStatus, type PrinterStatusFormState } from "./actions";

const labels: Record<PrinterStatus, string> = {
  PLANNED: "Planeada", AVAILABLE: "Disponible", PRINTING: "Imprimiendo",
  MAINTENANCE: "Mantenimiento", OUT_OF_SERVICE: "Fuera de servicio",
};
const initialState: PrinterStatusFormState = {};

export function PrinterStatusForm({ printerId, printerName, status }: { printerId: string; printerName: string; status: PrinterStatus }) {
  const [state, action, pending] = useActionState(updatePrinterStatus, initialState);
  const [draft, setDraft] = useState({ baseline: status, value: status });
  // A controlled value survives React's post-action reset; fresh server props still win.
  const selected = draft.baseline === status ? draft.value : status;
  const showFeedback = state.status === "error" || state.printerStatus === selected;

  return <form action={action} className="space-y-2">
    <input type="hidden" name="printerId" value={printerId} />
    <fieldset disabled={pending} className="flex flex-wrap items-center gap-2">
      <label className="sr-only" htmlFor={`status-${printerId}`}>Estado de {printerName}</label>
      <select id={`status-${printerId}`} name="status" value={selected} onChange={event => setDraft({ baseline: status, value: event.target.value as PrinterStatus })} className="h-11 rounded-lg border border-line bg-surface px-3 text-xs font-semibold text-ink">
        {Object.entries(labels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select>
      <button type="submit" disabled={pending} className="h-11 rounded-lg border border-line px-3 text-xs font-semibold text-brand-800 transition hover:border-brand-300 hover:bg-brand-50 disabled:opacity-50">{pending ? "Actualizando…" : "Actualizar"}</button>
    </fieldset>
    <div aria-live="polite">{showFeedback && state.message && <p role={state.status === "error" ? "alert" : "status"} className={`max-w-sm text-xs ${state.status === "error" ? "text-red-600" : "text-emerald-700"}`}>{state.message}</p>}</div>
  </form>;
}
