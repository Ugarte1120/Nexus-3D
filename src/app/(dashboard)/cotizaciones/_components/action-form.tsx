"use client";

import { useActionState, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { submitQuoteAction, type QuoteFormState } from "../actions";
import { QuoteConfirmation, type QuoteConfirmationKind, type QuoteConfirmationSummary } from "./quote-confirmation";

export const quoteInput = "min-h-12 w-full rounded-xl border border-line bg-surface px-3 py-2 text-base font-normal text-ink disabled:opacity-60";
export const primaryButton = "inline-flex min-h-12 items-center justify-center rounded-xl bg-brand-950 px-5 py-3 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-50";

export function ActionForm({ children, label, intent, values, confirm, confirmationSummary, disabled = false, disabledReason, secondary = false, tone = "neutral", formId, onPendingChange }: {
  children?: ReactNode; label: string; intent: string; values: Record<string, string>; formId?: string;
  confirm?: string; confirmationSummary?: QuoteConfirmationSummary; disabled?: boolean; disabledReason?: string; secondary?: boolean; tone?: "neutral" | "danger" | "blue"; onPendingChange?: (pending: boolean) => void;
}) {
  const form = useRef<HTMLFormElement>(null);
  const approved = useRef(false);
  const submitting = useRef(false);
  const helpId = useId();
  const [open, setOpen] = useState(false);
  const [showResult, setShowResult] = useState(false);
  const [state, action, pending] = useActionState<QuoteFormState, FormData>(async (previous, data) => {
    try {
      const result = await submitQuoteAction(previous, data);
      if (result.status === "success") setOpen(false);
      return result;
    } finally {
      submitting.current = false;
    }
  }, {});
  useEffect(() => { onPendingChange?.(pending); }, [pending, onPendingChange]);
  const kinds: Record<string, QuoteConfirmationKind> = { ACCEPTED: "accept", SENT: "send", REJECTED: "reject", EXPIRED: "expire" };
  const kind = intent === "issue" ? "issue" : intent === "order" ? "order" : kinds[values.status] ?? "default";
  const secondaryTone = {
    neutral: "border-line",
    danger: "border-red-200 bg-red-50 text-red-700 hover:bg-red-100",
    blue: "border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100",
  }[tone];
  const reason = pending ? "Espera a que termine esta operación." : disabled ? disabledReason : undefined;
  return <><form id={formId} ref={form} action={action} onSubmit={event => {
    if (pending || disabled || submitting.current) { event.preventDefault(); return; }
    if (confirm && !approved.current) {
      event.preventDefault();
      setShowResult(false);
      setOpen(true);
      return;
    }
    approved.current = false;
    submitting.current = true;
  }} className="space-y-3">
    <input type="hidden" name="intent" value={intent} />
    {Object.entries(values).map(([name, value]) => <input key={name} type="hidden" name={name} value={value} />)}
    <fieldset disabled={pending || disabled} className="min-w-0 space-y-3">{children}<button type="submit" aria-describedby={reason ? helpId : undefined} aria-haspopup={confirm ? "dialog" : undefined} className={`${secondary ? `min-h-12 rounded-xl border px-4 py-3 text-sm font-semibold disabled:opacity-50 ${secondaryTone}` : primaryButton} w-full`}>{pending ? "Procesando…" : label}</button></fieldset>
    {reason && <p id={helpId} className="text-xs leading-5 text-muted">{reason}</p>}
    {state.message && <p role={state.status === "error" ? "alert" : "status"} className={`text-sm ${state.status === "error" ? "text-red-600" : "text-emerald-700"}`}>{state.message}</p>}
  </form>{confirm && <QuoteConfirmation open={open} kind={kind} description={confirm} summary={confirmationSummary} pending={pending} error={showResult && !pending && state.status === "error" ? state.message : undefined} onClose={() => { if (!pending && !submitting.current) setOpen(false); }} onConfirm={() => {
    if (pending || disabled || submitting.current) return;
    approved.current = true;
    setShowResult(true);
    form.current?.requestSubmit();
    approved.current = false;
  }} />}</>;
}
