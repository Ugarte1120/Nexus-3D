"use client";

import { useEffect, useId, useRef } from "react";
import { ArrowRight, BadgeCheck, Check, FileCheck2, FileText, Info, LoaderCircle, ShieldCheck, X } from "lucide-react";
import { useDialogViewport } from "./use-dialog-viewport";

export type QuoteConfirmationSummary = { reference: string; customer: string; total: string; quantity: number };
export type QuoteConfirmationKind = "accept" | "issue" | "send" | "order" | "reject" | "expire" | "revoke" | "default";

const content: Record<QuoteConfirmationKind, { eyebrow: string; title: string; button: string; steps: string[]; note: string }> = {
  revoke: { eyebrow: "Acceso al documento", title: "Revocar ligas compartidas", button: "Revocar ligas", steps: [], note: "Las ligas compartidas dejarán de funcionar. Los archivos ya descargados no se eliminan. Podrás generar una nueva liga al enviar otra vez." },
  accept: {
    eyebrow: "Confirmación del cliente", title: "Una propuesta aceptada.\nEl siguiente paso, listo.", button: "Confirmar aceptación",
    steps: ["La cotización quedará registrada como aceptada por el cliente.", "Se vinculará su registro existente o se creará uno nuevo si no hay coincidencias."],
    note: "El pedido no se crea todavía. Podrás crearlo después, conservando los productos y precios aceptados.",
  },
  issue: {
    eyebrow: "Lista para compartir", title: "Tu propuesta,\nlista para el cliente.", button: "Generar PDF definitivo",
    steps: ["Se conservará una copia exacta del PDF con sus productos, precios y condiciones.", "El contenido comercial quedará protegido y dejará de ser editable."],
    note: "Este paso no envía la cotización, no la marca como enviada y no crea al cliente.",
  },
  send: { eyebrow: "Seguimiento de la propuesta", title: "Confirma que ya\ncompartiste la cotización.", button: "Sí, ya la envié", steps: [], note: "Esta acción solo registra el envío. No manda mensajes ni confirma la aceptación del cliente." },
  order: { eyebrow: "De propuesta a pedido", title: "Todo listo para\ncrear el pedido.", button: "Crear pedido", steps: ["El pedido conservará los productos, cantidades y precios que aceptó el cliente."], note: "Podrás continuar su seguimiento desde Pedidos." },
  reject: { eyebrow: "Cerrar propuesta", title: "Registrar como\nrechazada.", button: "Confirmar rechazo", steps: [], note: "La propuesta quedará cerrada. Si cambian las condiciones, prepara una nueva cotización." },
  expire: { eyebrow: "Cerrar propuesta", title: "Registrar como\nvencida.", button: "Marcar como vencida", steps: [], note: "La propuesta quedará cerrada. Prepara una nueva cotización si deseas retomarla." },
  default: { eyebrow: "Revisa antes de continuar", title: "Confirma el\nsiguiente paso.", button: "Confirmar y continuar", steps: [], note: "Revisa la información antes de confirmar esta acción." },
};

export function QuoteConfirmation({ open, kind, description, summary, pending, error, onConfirm, onClose }: {
  open: boolean; kind: QuoteConfirmationKind; description: string; summary?: QuoteConfirmationSummary;
  pending: boolean; error?: string; onConfirm: () => void; onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useDialogViewport(dialog);
  const cancel = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const descriptionId = useId();
  const copy = content[kind];
  const destructive = kind === "reject" || kind === "expire" || kind === "revoke";
  const Icon = kind === "accept" ? BadgeCheck : kind === "issue" ? FileCheck2 : ShieldCheck;

  useEffect(() => {
    if (!open) return;
    const element = dialog.current;
    if (!element) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    element.showModal();
    cancel.current?.focus({ preventScroll: true });
    return () => {
      document.body.style.overflow = previousOverflow;
      if (element.open) element.close();
    };
  }, [open]);

  return <dialog ref={dialog} aria-labelledby={titleId} aria-describedby={descriptionId} aria-busy={pending}
    onCancel={event => { event.preventDefault(); if (!pending) onClose(); }}
    onClick={event => {
      if (pending || event.target !== event.currentTarget) return;
      const bounds = event.currentTarget.getBoundingClientRect();
      if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) onClose();
    }}
    className="quote-dialog quote-confirmation m-auto w-[calc(100%-1rem)] max-w-xl overflow-hidden rounded-[1.5rem] border border-line bg-surface p-0 text-ink shadow-[0_32px_100px_-20px_rgba(0,15,35,0.55)] backdrop:bg-[#001023]/65 backdrop:backdrop-blur-md">
    <div className="quote-dialog-layout">
    <header className="relative isolate shrink-0 overflow-hidden bg-brand-950 px-5 py-4 sm:px-8 sm:py-6">
      <div aria-hidden="true" className="pointer-events-none absolute -right-12 -top-24 -z-10 size-72 rounded-full border-[40px] border-white/[0.035]" />
      <div aria-hidden="true" className="pointer-events-none absolute -bottom-32 right-20 -z-10 size-64 rounded-full bg-brand-500/15 blur-3xl" />
      <button type="button" aria-label="Cerrar confirmación" onClick={onClose} disabled={pending} className="absolute right-4 top-4 grid size-11 place-items-center rounded-full text-white/65 transition hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:cursor-not-allowed disabled:opacity-40"><X size={20} aria-hidden="true" /></button>
      <div className="mb-3 flex items-center gap-3 pr-10"><span className={`grid size-9 shrink-0 place-items-center rounded-xl border ${destructive ? "border-white/20 bg-white/10 text-white" : "border-accent-400/25 bg-accent-400/10 text-accent-400"}`}><Icon size={22} strokeWidth={1.6} aria-hidden="true" /></span><p className="text-[10px] font-bold uppercase tracking-[0.18em] text-white/65 sm:text-xs">{copy.eyebrow}</p></div>
      <h2 id={titleId} className="pr-5 text-xl font-semibold leading-tight tracking-tight text-white sm:whitespace-pre-line sm:text-[2rem]">{copy.title}</h2>
    </header>
    <div className="min-h-0 space-y-4 overflow-y-auto overscroll-contain px-5 py-4 sm:px-8">
      <p id={descriptionId} className="text-sm leading-6 text-muted">{description}</p>
      {summary && <section aria-label="Resumen de la cotización" className="rounded-2xl border border-line bg-canvas p-4 sm:p-5">
        <div className="flex items-center gap-2 text-xs font-semibold text-muted"><FileText size={15} aria-hidden="true" /><span className="break-all">{summary.reference}</span><span aria-hidden="true" className="ml-auto size-1.5 shrink-0 rounded-full bg-accent-500" /></div>
        <p className="mt-3 break-words text-lg font-semibold leading-snug tracking-tight">{summary.customer || "Cliente de la cotización"}</p>
        <div className="mt-4 flex flex-wrap items-end justify-between gap-3 border-t border-line pt-4"><p className="text-xs text-muted">{summary.quantity} {summary.quantity === 1 ? "unidad cotizada" : "unidades cotizadas"}</p><div className="ml-auto text-right"><p className="text-[10px] font-semibold uppercase tracking-widest text-muted">Total de la propuesta</p><p className="mt-1 break-words text-2xl font-bold tracking-tight text-brand-950">{summary.total}</p></div></div>
      </section>}
      {copy.steps.length > 0 && <section aria-label="Qué sucederá al confirmar"><h3 className="text-xs font-bold uppercase tracking-wider text-muted">Al confirmar</h3><ul className="mt-4 space-y-3">{copy.steps.map(step => <li key={step} className="flex items-start gap-3 text-sm leading-6"><span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-emerald-50 text-emerald-700"><Check size={13} strokeWidth={2.5} aria-hidden="true" /></span><span>{step}</span></li>)}</ul></section>}
      <div className="flex items-start gap-3 rounded-xl border border-brand-100 bg-brand-50 px-4 py-3.5 text-xs leading-5 text-brand-800"><Info size={17} className="mt-0.5 shrink-0" aria-hidden="true" /><p>{copy.note}</p></div>
      {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm leading-6 text-red-700">{error}</p>}
    </div>
    <footer className="shrink-0 border-t border-line bg-canvas px-5 pt-3 pb-[max(.75rem,env(safe-area-inset-bottom))] sm:px-8 sm:py-5">
      <div className="flex flex-col-reverse gap-3 sm:flex-row"><button ref={cancel} type="button" onClick={onClose} disabled={pending} className="inline-flex min-h-12 items-center justify-center rounded-xl border border-line bg-surface px-5 py-3 text-sm font-semibold text-muted transition hover:border-brand-300 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 disabled:cursor-not-allowed disabled:opacity-50 sm:flex-1">Volver a revisar</button>
        <button type="button" onClick={onConfirm} disabled={pending} className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-bold shadow-sm transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 disabled:cursor-wait disabled:opacity-60 sm:flex-[1.5] ${destructive ? "bg-danger-solid text-white hover:bg-danger-solid-hover" : "bg-accent-400 text-on-accent hover:bg-accent-500"}`}>
          {pending ? <><LoaderCircle size={17} className="motion-safe:animate-spin" aria-hidden="true" />Procesando…</> : <>{copy.button}<ArrowRight size={17} aria-hidden="true" /></>}
        </button></div>
      <p className="mt-3 text-center text-[11px] leading-5 text-muted">{pending ? "Estamos guardando los cambios. Espera un momento." : "Nada cambiará hasta que confirmes."}</p>
    </footer>
    </div>
  </dialog>;
}
