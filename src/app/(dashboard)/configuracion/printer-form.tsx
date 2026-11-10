"use client";

import { useEffect, useRef, useActionState } from "react";
import { createPrinter, type WorkshopFormState } from "./actions";

type PrinterFormProps = {
  businessConfigured: boolean;
  technologies: Array<{ id: string; name: string }>;
};

const initialState: WorkshopFormState = {};
const inputClassName =
  "mt-2 h-11 w-full rounded-xl border border-line bg-surface px-3.5 text-sm text-ink outline-none transition focus:border-brand-500 focus:ring-4 focus:ring-brand-100";

export function PrinterForm({
  businessConfigured,
  technologies,
}: PrinterFormProps) {
  const [state, formAction, pending] = useActionState(createPrinter, initialState);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.status === "success") formRef.current?.reset();
  }, [state]);

  return (
    <form ref={formRef} action={formAction} className="space-y-5">
      <div className="grid gap-5 md:grid-cols-2">
        <label className="text-sm font-semibold text-ink">
          Nombre de la impresora
          <input
            name="name"
            required
            maxLength={100}
            placeholder="Ej. Bambu Lab A1"
            className={inputClassName}
          />
        </label>
        <label className="text-sm font-semibold text-ink">
          Tecnología
          <select
            name="technologyProfileId"
            required
            defaultValue=""
            className={inputClassName}
          >
            <option value="" disabled>
              Selecciona una tecnología
            </option>
            {technologies.map((technology) => (
              <option key={technology.id} value={technology.id}>
                {technology.name}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm font-semibold text-ink">
          Fabricante
          <input
            name="manufacturer"
            maxLength={100}
            placeholder="Ej. Bambu Lab"
            className={inputClassName}
          />
        </label>
        <label className="text-sm font-semibold text-ink">
          Modelo
          <input
            name="model"
            maxLength={100}
            placeholder="Ej. A1"
            className={inputClassName}
          />
        </label>
        <label className="text-sm font-semibold text-ink">
          Estado inicial
          <select name="status" defaultValue="AVAILABLE" className={inputClassName}>
            <option value="PLANNED">Planeada</option>
            <option value="AVAILABLE">Disponible</option>
            <option value="MAINTENANCE">Mantenimiento</option>
            <option value="OUT_OF_SERVICE">Fuera de servicio</option>
          </select>
        </label>
        <label className="text-sm font-semibold text-ink">
          Potencia nominal (W)
          <input
            name="powerWatts"
            type="number"
            min="1"
            step="1"
            placeholder="350"
            className={inputClassName}
          />
        </label>
        <label className="text-sm font-semibold text-ink">
          Costo de adquisición
          <input
            name="acquisitionCost"
            type="number"
            min="0"
            step="0.01"
            placeholder="0.00"
            className={inputClassName}
          />
        </label>
        <label className="text-sm font-semibold text-ink">
          Costo de máquina por hora
          <input
            name="machineHourlyCost"
            type="number"
            min="0"
            step="0.01"
            required
            placeholder="0.00"
            className={inputClassName}
          />
        </label>
      </div>

      <div aria-live="polite" className="min-h-6">
        {state.message ? (
          <p
            className={`rounded-lg px-3 py-2 text-sm font-medium ${
              state.status === "success"
                ? "bg-emerald-50 text-emerald-700"
                : "bg-red-50 text-red-700"
            }`}
          >
            {state.message}
          </p>
        ) : null}
      </div>

      <button
        type="submit"
        disabled={pending || !businessConfigured || technologies.length === 0}
        className="rounded-xl bg-brand-950 px-5 py-3 text-sm font-bold text-white transition hover:bg-brand-900 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {pending ? "Registrando…" : "Registrar impresora"}
      </button>
      {!businessConfigured ? (
        <p className="text-xs text-muted">
          Guarda primero la información del negocio para habilitar el registro.
        </p>
      ) : null}
    </form>
  );
}
