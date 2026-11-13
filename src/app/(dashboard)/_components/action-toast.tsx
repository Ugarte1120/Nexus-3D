"use client";

import { useEffect, useState } from "react";
import { CircleAlert, CircleCheck, X } from "lucide-react";
import type { OperationState } from "@/domain/operations/status-actions";

export function ActionToast({ feedback }: { feedback: OperationState }) {
  const [dismissed, setDismissed] = useState<OperationState | null>(null);
  useEffect(() => {
    if (!feedback.message) return;
    const timer = window.setTimeout(() => setDismissed(feedback), feedback.status === "error" ? 8000 : 5000);
    return () => window.clearTimeout(timer);
  }, [feedback]);

  const visible = Boolean(feedback.message) && dismissed !== feedback;
  const error = feedback.status === "error";
  return <div aria-live={error ? "assertive" : "polite"} aria-atomic="true" className="pointer-events-none fixed inset-x-4 top-[calc(5rem+env(safe-area-inset-top))] z-[100] flex justify-center lg:top-6 lg:left-auto lg:right-6">
    {visible && <div role={error ? "alert" : "status"} className={`pointer-events-auto flex w-full max-w-md items-start gap-3 rounded-2xl border p-5 text-white shadow-[0_12px_40px_rgba(0,0,0,0.35)] ring-1 ring-white/20 ${error ? "border-[#fca5a5] bg-[#991b1b]" : "border-[#6ee7b7] bg-[#065f46]"}`}>
      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-white/15">{error ? <CircleAlert size={24} aria-hidden="true" /> : <CircleCheck size={24} aria-hidden="true" />}</span>
      <div className="min-w-0 flex-1"><p className="text-sm font-bold">{error ? "No se pudo completar" : "Operación completada"}</p><p className="mt-1 break-words text-sm leading-6">{feedback.message}</p></div>
      <button type="button" aria-label="Cerrar notificación" onClick={() => setDismissed(feedback)} className="-m-2 inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-xl transition hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"><X size={18} aria-hidden="true" /></button>
    </div>}
  </div>;
}
