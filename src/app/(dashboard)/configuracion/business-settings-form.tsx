"use client";

import { useActionState } from "react";
import {
  saveBusinessSettings,
  type WorkshopFormState,
} from "./actions";

type BusinessSettingsFormProps = {
  initialValues: {
    currencyCode: string;
    defaultMarginPercent: string;
    electricityRate: string;
    laborHourlyCost: string;
    locale: string;
    name: string;
    timezone: string;
  };
};

const initialState: WorkshopFormState = {};
const inputClassName =
  "mt-2 h-11 w-full rounded-xl border border-line bg-surface px-3.5 text-sm text-ink outline-none transition focus:border-brand-500 focus:ring-4 focus:ring-brand-100";

export function BusinessSettingsForm({ initialValues }: BusinessSettingsFormProps) {
  const [state, formAction, pending] = useActionState(
    saveBusinessSettings,
    initialState,
  );

  return (
    <form action={formAction} className="space-y-5">
      <div className="grid gap-5 md:grid-cols-2">
        <label className="text-sm font-semibold text-ink md:col-span-2">
          Nombre del negocio
          <input
            name="name"
            required
            maxLength={120}
            defaultValue={initialValues.name}
            className={inputClassName}
          />
        </label>
        <label className="text-sm font-semibold text-ink">
          Moneda
          <select
            name="currencyCode"
            defaultValue={initialValues.currencyCode}
            className={inputClassName}
          >
            <option value="MXN">MXN — Peso mexicano</option>
            <option value="USD">USD — Dólar estadounidense</option>
            <option value="EUR">EUR — Euro</option>
          </select>
        </label>
        <label className="text-sm font-semibold text-ink">
          Configuración regional
          <select
            name="locale"
            defaultValue={initialValues.locale}
            className={inputClassName}
          >
            <option value="es-MX">Español (México)</option>
            <option value="es-ES">Español (España)</option>
            <option value="en-US">English (United States)</option>
          </select>
        </label>
        <label className="text-sm font-semibold text-ink">
          Zona horaria
          <select
            name="timezone"
            defaultValue={initialValues.timezone}
            className={inputClassName}
          >
            <option value="America/Mexico_City">Ciudad de México</option>
            <option value="America/Cancun">Cancún</option>
            <option value="America/Chihuahua">Chihuahua</option>
            <option value="America/Tijuana">Tijuana</option>
            <option value="UTC">UTC</option>
          </select>
        </label>
        <label className="text-sm font-semibold text-ink">
          Tarifa eléctrica por kWh
          <input
            name="electricityRate"
            type="number"
            min="0"
            step="0.0001"
            required
            defaultValue={initialValues.electricityRate}
            className={inputClassName}
          />
        </label>
        <label className="text-sm font-semibold text-ink">
          Mano de obra por hora
          <input
            name="laborHourlyCost"
            type="number"
            min="0"
            step="0.01"
            required
            defaultValue={initialValues.laborHourlyCost}
            className={inputClassName}
          />
        </label>
        <label className="text-sm font-semibold text-ink">
          Margen objetivo predeterminado
          <div className="relative">
            <input
              name="defaultMarginPercent"
              type="number"
              min="0"
              max="99.99"
              step="0.01"
              required
              defaultValue={initialValues.defaultMarginPercent}
              className={`${inputClassName} pr-10`}
            />
            <span className="pointer-events-none absolute right-3 top-5 text-sm text-muted">
              %
            </span>
          </div>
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
        disabled={pending}
        className="rounded-xl bg-brand-950 px-5 py-3 text-sm font-bold text-white transition hover:bg-brand-900 disabled:cursor-wait disabled:opacity-65"
      >
        {pending ? "Guardando…" : "Guardar configuración"}
      </button>
    </form>
  );
}
