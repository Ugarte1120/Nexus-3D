"use client";

import { useActionState, useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Layers3, PackageCheck, Play } from "lucide-react";
import type { OperationState, StatusAction } from "@/domain/operations/status-actions";
import { submitOperationStatus } from "./operation-status-action";
import { ActionToast } from "./action-toast";

export function OperationActions({ kind, id, reference, actions, detail = false, linkAction }: {
  kind: "order" | "production"; id: string; reference: string; actions: StatusAction[]; detail?: boolean;
  linkAction?: { href: string; label: string };
}) {
  const form = useRef<HTMLFormElement>(null);
  const submitter = useRef<HTMLButtonElement | null>(null);
  const approved = useRef(false);
  const submitting = useRef(false);
  const [confirming, setConfirming] = useState<StatusAction | null>(null);
  const [state, action, pending] = useActionState<OperationState, FormData>(async (previous, data) => {
    try { return await submitOperationStatus(previous, data); }
    finally { submitting.current = false; }
  }, {});
  const visible = detail ? actions : actions.filter(item => !item.danger);
  const controlSize = detail ? "px-4 py-2.5 text-sm" : "px-3 py-2 text-xs";
  const orderCard = kind === "order" && !detail;
  const primaryTone = "bg-brand-950 text-white hover:bg-brand-800";

  if (!detail && !visible.length && !linkAction && !state.message) return null;

  return <div>
    <form ref={form} action={action} aria-label={`Acciones de ${reference}`} onSubmit={event => {
      if (pending || submitting.current) { event.preventDefault(); return; }
      const button = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
      const selected = visible.find(item => item.status === button?.value);
      if (!selected) { event.preventDefault(); return; }
      if (selected.confirmation && !approved.current) {
        event.preventDefault(); submitter.current = button; setConfirming(selected); return;
      }
      approved.current = false;
      submitting.current = true;
      setConfirming(null);
    }}>
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name={kind === "order" ? "orderId" : "jobId"} value={id} />
      <fieldset disabled={pending} className={`flex min-w-0 flex-wrap gap-2 ${detail ? "flex-col" : "items-center"}`}>
        {visible.map((item, index) => <button key={item.status} type="submit" name="status" value={item.status} aria-haspopup={item.confirmation ? "dialog" : undefined} className={`relative z-20 min-h-11 rounded-xl inline-flex items-center justify-center gap-2 font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 disabled:cursor-wait disabled:opacity-50 ${orderCard ? "w-full" : ""} ${controlSize} ${item.danger ? "border border-red-200 bg-red-50 text-red-700 hover:bg-red-100" : kind === "order" && item.status === "COMPLETED" ? "bg-emerald-700 text-white hover:bg-emerald-800" : index === 0 ? primaryTone : "border border-line bg-surface text-brand-800 hover:bg-brand-50"}`}>{orderCard && item.status === "COMPLETED" && <PackageCheck size={16} aria-hidden="true" className="shrink-0" />}{kind === "production" && item.status === "PRINTING" && <Play size={16} aria-hidden="true" className="shrink-0" />}{pending ? "Actualizando…" : item.label}</button>)}
        {linkAction && <Link href={linkAction.href} aria-disabled={pending || undefined} tabIndex={pending ? -1 : undefined} onClick={event => { if (pending || submitting.current) event.preventDefault(); }} className={`relative z-20 inline-flex min-h-11 items-center justify-center gap-2 rounded-xl font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 ${orderCard ? `w-full ${primaryTone}` : "border border-line text-brand-800 hover:bg-brand-50"} ${controlSize} ${pending ? "cursor-wait opacity-50" : ""}`}>{orderCard && <Layers3 size={16} aria-hidden="true" className="shrink-0" />}{linkAction.label}{!orderCard && <ArrowUpRight size={15} aria-hidden="true" />}</Link>}
      </fieldset>
    </form>
    {state.status === "success" && <ActionToast feedback={state} />}
    <div aria-live="polite">{state.status === "error" && state.message && <p role="alert" className="relative z-20 mt-3 text-xs leading-5 text-red-700">{state.message}</p>}</div>
    {detail && !actions.length && <p className="text-sm text-muted">No hay cambios de estado disponibles en este momento.</p>}
    <OperationConfirmation selected={confirming} reference={reference} onClose={() => setConfirming(null)} onConfirm={() => {
      if (pending || submitting.current) return;
      approved.current = true;
      form.current?.requestSubmit(submitter.current ?? undefined);
      approved.current = false;
    }} />
  </div>;
}

function OperationConfirmation({ selected, reference, onConfirm, onClose }: { selected: StatusAction | null; reference: string; onConfirm: () => void; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  const title = useId();
  const description = useId();
  useEffect(() => {
    if (!selected) return;
    const element = dialog.current;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    element?.showModal();
    cancel.current?.focus();
    return () => { element?.close(); document.body.style.overflow = overflow; };
  }, [selected]);
  return <dialog ref={dialog} aria-labelledby={title} aria-describedby={description} onCancel={event => { event.preventDefault(); onClose(); }} className="m-auto max-h-[85dvh] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-2xl border border-line bg-surface p-5 text-ink shadow-xl backdrop:bg-brand-950/60 sm:p-6">
    <p className="section-kicker">{reference}</p><h2 id={title} className="mt-2 text-xl font-semibold">{selected?.label}</h2>
    <p id={description} className="mt-3 text-sm leading-6 text-muted">{selected?.confirmation}</p>
    <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row"><button ref={cancel} type="button" onClick={onClose} className="min-h-12 flex-1 rounded-xl border border-line px-4 text-sm font-semibold">Volver</button><button type="button" onClick={onConfirm} className={`min-h-12 flex-1 rounded-xl px-4 text-sm font-bold text-white ${selected?.danger ? "bg-danger-solid" : "bg-brand-950"}`}>Confirmar</button></div>
  </dialog>;
}
