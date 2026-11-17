"use client";

import { useId } from "react";

export function ManualPriceField({ value, onChange, currency, className, disabled = false }: {
  value: string; onChange: (value: string) => void; currency: string; className: string; disabled?: boolean;
}) {
  const warningId = useId();
  return <div className="mt-5 space-y-3">
    <label className="block text-sm font-semibold">Precio de venta personalizado ({currency})
      <input name="manualPrice" type="number" inputMode="decimal" min="0.01" max="9999999999.99" step="0.01" value={value} disabled={disabled} onChange={event => onChange(event.target.value)} placeholder="Usar precio sugerido" aria-describedby={value ? warningId : undefined} className={className} />
    </label>
    {value !== "" && <>
      <p id={warningId} role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">El precio fue modificado manualmente y puede no coincidir al 100 % con el cálculo sugerido. El margen objetivo podría variar. El desglose corresponde al precio sugerido.</p>
      <button type="button" disabled={disabled} onClick={() => onChange("")} className="min-h-11 text-sm font-semibold text-brand-800 underline">Restablecer precio sugerido</button>
    </>}
  </div>;
}
