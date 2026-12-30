"use client";

import { useActionState } from "react";
import { LoaderCircle, Trash2 } from "lucide-react";
import { deleteNfcProfile, type NfcProfileState } from "./actions";

export function DeleteNfcProfileButton({ profileId, name }: { profileId: string; name: string }) {
  const action = deleteNfcProfile.bind(null, profileId);
  const [state, formAction, pending] = useActionState(action, {} as NfcProfileState);
  return <section className="rounded-2xl border border-red-200 bg-red-50/60 p-5 sm:flex sm:items-center sm:justify-between sm:gap-6">
    <div><h2 className="text-sm font-bold text-red-900">Eliminar esta página NFC</h2><p className="mt-1 text-xs leading-5 text-red-800">Retira la página y su imagen de GitHub Pages y borra el perfil de Nexus. Las etiquetas programadas dejarán de abrir esta página.</p></div>
    <form action={formAction} onSubmit={event => {
      if (!window.confirm(`¿Eliminar “${name}” y retirar su página pública? Esta acción no se puede deshacer.`)) event.preventDefault();
    }} className="mt-4 sm:mt-0">
      <button disabled={pending} className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-red-300 bg-white px-4 text-sm font-semibold text-red-800 transition hover:bg-red-100 disabled:opacity-60 sm:w-auto">
        {pending ? <LoaderCircle aria-hidden="true" className="size-4 animate-spin motion-reduce:animate-none" /> : <Trash2 aria-hidden="true" className="size-4" />}
        {pending ? "Eliminando…" : "Eliminar página"}
      </button>
    </form>
    {state.message && <p role="status" className="mt-3 text-xs text-red-800 sm:basis-full">{state.message}</p>}
  </section>;
}
