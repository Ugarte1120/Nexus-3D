"use client";

import Link from "next/link";
import { useActionState } from "react";
import { completeAccountLink, type AcceptLinkState } from "./actions";

export function AcceptLinkForm() {
  const [state, action, pending] = useActionState(async (previous: AcceptLinkState, form: FormData) => {
    form.set("token", new URLSearchParams(window.location.hash.slice(1)).get("token") ?? "");
    const result = await completeAccountLink(previous, form);
    if (result.status === "success") window.history.replaceState(null, "", window.location.pathname);
    return result;
  }, {} as AcceptLinkState);
  const field = "mt-2 h-12 w-full rounded-xl border border-line bg-surface px-4 text-base";
  return <form action={action} className="mt-6 space-y-5">
    <label className="block text-sm font-semibold">Nueva contraseña<input name="password" type="password" required minLength={12} maxLength={128} autoComplete="new-password" className={field} /></label>
    <label className="block text-sm font-semibold">Confirmar contraseña<input name="confirmation" type="password" required minLength={12} maxLength={128} autoComplete="new-password" className={field} /></label>
    <p className="text-xs leading-5 text-muted">Usa entre 12 y 128 caracteres. Al continuar, iniciarás sesión con la cuenta asociada al enlace.</p>
    <div aria-live="polite">{state.message && <p className={`rounded-xl p-3 text-sm ${state.status === "error" ? "bg-red-50 text-red-700" : "bg-emerald-50 text-emerald-700"}`}>{state.message}</p>}</div>
    <button disabled={pending || state.status === "success"} className="min-h-12 w-full rounded-xl bg-brand-950 px-4 py-3 font-bold text-white disabled:opacity-50">{pending ? "Guardando…" : "Guardar contraseña y entrar"}</button>
    <Link href="/login" className="block text-center text-sm font-semibold text-brand-700">Volver a iniciar sesión</Link>
  </form>;
}
