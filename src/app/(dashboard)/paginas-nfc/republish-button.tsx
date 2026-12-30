"use client";

import { useActionState } from "react";
import { ExternalLink, LoaderCircle, Radio } from "lucide-react";
import { republishNfcProfile, type NfcProfileState } from "./actions";

export function RepublishNfcProfileButton({ profileId, url }: { profileId: string; url: string }) {
  const action = republishNfcProfile.bind(null, profileId);
  const [state, formAction, pending] = useActionState(action, {} as NfcProfileState);
  return <div className="flex flex-wrap items-center gap-2"><a href={url} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-line bg-surface px-4 text-sm font-semibold text-ink hover:bg-canvas"><ExternalLink aria-hidden="true" className="size-4" /> Ver página</a><form action={formAction}><button disabled={pending} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-brand-700 px-4 text-sm font-semibold text-white hover:bg-brand-800 disabled:opacity-60">{pending ? <LoaderCircle aria-hidden="true" className="size-4 animate-spin" /> : <Radio aria-hidden="true" className="size-4" />}{pending ? "Publicando…" : "Volver a publicar"}</button></form>{state.message && <p role="status" className={`basis-full text-xs ${state.status === "error" ? "text-red-700" : "text-emerald-700"}`}>{state.message}</p>}</div>;
}
