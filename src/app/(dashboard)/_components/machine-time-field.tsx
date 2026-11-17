"use client";

import { useId, useState } from "react";
import { toMachineMinutes, type MachineTimeUnit } from "@/domain/pricing/price-selection";

export function MachineTimeField({ minutes, unit, onChange, className, containerClassName, min = 0 }: {
  minutes: string; unit: MachineTimeUnit;
  onChange: (minutes: string, unit: MachineTimeUnit) => void;
  className: string; containerClassName?: string; min?: number;
}) {
  const helpId = useId();
  const help = unit === "hours" ? `Equivale a ${minutes || "0"} minutos. Las horas se redondean al minuto más cercano.` : min > 0 ? "Tiempo de impresión por unidad, mínimo 1 minuto." : null;
  const [editing, setEditing] = useState<{ minutes: string; unit: MachineTimeUnit; text: string } | null>(null);
  const value = editing?.minutes === minutes && editing.unit === unit ? editing.text
    : minutes === "" ? "" : String(Number(minutes) / (unit === "hours" ? 60 : 1));
  return <div className={containerClassName}>
    <label htmlFor={`${helpId}-value`} className="block text-sm font-semibold">Tiempo de impresión (obligatorio)</label>
    <div className="grid grid-cols-[minmax(0,1fr)_7rem] items-start gap-2">
      <input id={`${helpId}-value`} type="number" inputMode={unit === "hours" ? "decimal" : "numeric"} min={unit === "hours" ? min / 60 : min} step={unit === "hours" ? "any" : "1"} required value={value} aria-describedby={help ? helpId : undefined} className={`${className} min-w-0`} onChange={event => {
        const text = event.target.value;
        const next = toMachineMinutes(text, unit);
        setEditing({ minutes: next, unit, text });
        onChange(next, unit);
      }} />
      <select aria-label="Unidad de tiempo" value={unit} className={`${className} min-w-0`} onChange={event => { setEditing(null); onChange(minutes, event.target.value as MachineTimeUnit); }}>
        <option value="minutes">Minutos</option><option value="hours">Horas</option>
      </select>
    </div>
    <input type="hidden" name="machineMinutes" value={minutes} />
    <input type="hidden" name="machineTimeUnit" value={unit} />
    {help && <p id={helpId} className="mt-2 text-xs text-muted">{help}</p>}
  </div>;
}
