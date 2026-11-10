"use client";

import { useActionState, useState } from "react";
import { KeyRound, LoaderCircle, ShieldCheck, ShieldOff } from "lucide-react";
import { manageUsers, type UserActionState } from "./actions";

const actionStyles = {
  invite: "border-brand-700 bg-brand-700 text-white enabled:hover:bg-brand-800",
  regenerate: "border-brand-100 bg-brand-50 text-brand-800 enabled:hover:bg-brand-100",
  recovery: "border-brand-100 bg-brand-50 text-brand-800 enabled:hover:bg-brand-100",
  disable: "border-red-200 bg-red-50 text-red-700 enabled:hover:bg-red-100",
  enable: "border-emerald-200 bg-emerald-50 text-emerald-800 enabled:hover:bg-emerald-100",
  revoke: "border-red-200 bg-red-50 text-red-700 enabled:hover:bg-red-100",
};

export function UserActionForm({ intent, userId, linkId, label }: {
  intent: "invite" | "regenerate" | "recovery" | "disable" | "enable" | "revoke";
  userId?: string; linkId?: string; label: string;
}) {
  const [state, action, pending] = useActionState(manageUsers, {} as UserActionState);
  const [copiedUrl, setCopiedUrl] = useState("");
  const [copyError, setCopyError] = useState(false);
  const iconOnly = intent === "enable" || intent === "disable" || intent === "recovery";
  const ActionIcon = intent === "recovery" ? KeyRound : intent === "enable" ? ShieldCheck : ShieldOff;
  const field = "mt-2 h-11 w-full rounded-xl border border-line bg-surface px-3 text-sm transition focus:border-brand-500";
  return (
    <form action={action} className={iconOnly ? "grid min-w-0 max-w-64 justify-items-end gap-3" : "min-w-0 space-y-4"}>
      <input type="hidden" name="intent" value={intent} />
      {userId && <input type="hidden" name="userId" value={userId} />}
      {linkId && <input type="hidden" name="linkId" value={linkId} />}
      {intent === "invite" && <div className="grid gap-4 sm:grid-cols-2">
        <label className="text-sm font-semibold">Nombre<input name="name" required maxLength={120} autoComplete="off" className={field} /></label>
        <label className="text-sm font-semibold">Correo electrónico<input name="email" type="email" required maxLength={254} autoComplete="off" className={field} /></label>
      </div>}
      <button disabled={pending} aria-label={iconOnly ? (pending ? `Procesando: ${label}` : label) : undefined} aria-busy={pending} className={`group relative inline-flex items-center justify-center rounded-xl border text-center text-sm font-semibold leading-5 transition disabled:cursor-not-allowed disabled:opacity-50 ${iconOnly ? "size-11 shrink-0" : `w-full px-4 py-2 ${intent === "invite" ? "min-h-12 sm:w-auto" : "h-14"}`} ${actionStyles[intent]}`}>
        {iconOnly ? <>
          {pending ? <LoaderCircle aria-hidden="true" className="size-5 animate-spin motion-reduce:animate-none" /> : <ActionIcon aria-hidden="true" className="size-5" />}
          <span aria-hidden="true" className="pointer-events-none invisible absolute right-0 bottom-full z-10 mb-2 w-max max-w-56 rounded-lg bg-brand-950 px-3 py-2 text-xs font-medium text-white shadow-lg group-hover:visible group-focus-visible:visible">{pending ? "Procesando…" : label}</span>
        </> : pending ? "Procesando…" : label}
      </button>
      <div aria-live="polite" className={iconOnly && !state.message ? "sr-only" : undefined}>
        {state.message && <p className={`rounded-xl border p-3 text-sm leading-6 ${state.status === "error" ? "border-red-200 bg-red-50 text-red-700" : "border-emerald-200 bg-emerald-50 text-emerald-800"}`}>{state.message}</p>}
      </div>
      {state.url && <div className="space-y-3 rounded-xl border border-brand-100 bg-brand-50 p-4">
        <label className="block text-sm font-semibold">Enlace privado (solo se muestra al generarlo)
          <input type="text" readOnly value={state.url} onFocus={event => event.currentTarget.select()} className={field} />
        </label>
        <p className="text-xs text-muted">Vence: {new Date(state.expiresAt!).toLocaleString("es-MX")}. Generar otro invalida el anterior.</p>
        <button type="button" onClick={async () => {
          try { await navigator.clipboard.writeText(state.url!); setCopiedUrl(state.url!); setCopyError(false); }
          catch { setCopyError(true); }
        }} className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-brand-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-800 sm:w-auto">
          {copiedUrl === state.url ? "Copiado" : "Copiar enlace"}
        </button>
        {copyError && <p role="status" className="text-sm text-muted">Selecciona el enlace y cópialo manualmente.</p>}
      </div>}
    </form>
  );
}
