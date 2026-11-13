"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Download, Eye, X } from "lucide-react";
import { shortId } from "@/domain/operations/format";
import { useDialogViewport } from "./use-dialog-viewport";

export function PdfActions({ quoteId, disabled, disabledReason, issued }: { quoteId: string; disabled: boolean; disabledReason?: string; issued: boolean }) {
  const [url, setUrl] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [open, setOpen] = useState(false);
  useDialogViewport(dialog);
  useEffect(() => {
    if (!open) return;
    const element = dialog.current;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    element?.showModal();
    return () => { document.body.style.overflow = previous; element?.close(); };
  }, [open]);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  async function load(download: boolean) {
    setPending(true); setError("");
    try {
      const response = await fetch(`/cotizaciones/${quoteId}/pdf`, { cache: "no-store" });
      if (!response.ok) {
        const body = await response.json().catch(() => ({ error: "No se pudo generar el PDF. Revisa tu sesión e inténtalo nuevamente." }));
        throw new Error(body.error ?? "No se pudo generar el PDF.");
      }
      if (!response.headers.get("content-type")?.includes("application/pdf")) throw new Error("La sesión expiró o el documento no está disponible. Recarga e inténtalo nuevamente.");
      const nextUrl = URL.createObjectURL(await response.blob());
      setUrl(nextUrl);
      if (download) {
        const link = document.createElement("a"); link.href = nextUrl; link.download = `COT-${shortId(quoteId)}${issued ? "" : "-borrador"}.pdf`; link.click();
      } else setOpen(true);
    } catch (error) { setError(error instanceof Error ? error.message : "No se pudo generar el PDF."); }
    finally { setPending(false); }
  }
  return <div className="space-y-2">
    <div className="grid grid-cols-2 gap-2">
      <button type="button" aria-describedby={`${titleId}-help`} disabled={disabled || pending} onClick={() => load(false)} className="flex min-h-12 items-center justify-center gap-2 rounded-xl border border-line px-3 text-sm font-semibold disabled:opacity-50"><Eye size={17} />Vista previa</button>
      <button type="button" aria-describedby={`${titleId}-help`} disabled={disabled || pending} onClick={() => load(true)} className="flex min-h-12 items-center justify-center gap-2 rounded-xl border border-line px-3 text-sm font-semibold disabled:opacity-50"><Download size={17} />PDF</button>
    </div>
    <p id={`${titleId}-help`} className="text-xs leading-5 text-muted">{pending ? "Preparando documento…" : disabled ? disabledReason || "Guarda los cambios antes de generar el PDF." : issued ? "Documento original conservado. Descárgalo y compártelo con el cliente; descargar no cambia el estado." : "Vista previa del borrador. Genera el PDF definitivo cuando termines de revisar la propuesta."}</p>
    {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
    <dialog ref={dialog} aria-labelledby={titleId} className="quote-dialog m-auto w-[calc(100%-1rem)] max-w-5xl overflow-hidden rounded-2xl border border-line bg-surface p-0 text-ink backdrop:bg-black/60" onCancel={event => { event.preventDefault(); setOpen(false); }} onClick={event => { if (event.target === event.currentTarget) setOpen(false); }}>
      <div className="quote-dialog-layout h-[calc(var(--dialog-height)-1rem)]">
      <header className="flex shrink-0 items-center justify-between gap-3 border-b border-line px-4 py-3"><div><h3 id={titleId} className="font-semibold">COT-{shortId(quoteId)}</h3><p className="text-xs text-muted">{issued ? "PDF definitivo" : "Vista previa · borrador"}</p></div><button type="button" aria-label="Cerrar vista previa" onClick={() => setOpen(false)} className="grid size-11 shrink-0 place-items-center rounded-xl border border-line"><X size={20} /></button></header>
      {url && <><iframe title="Vista previa de la cotización" src={url} className="min-h-0 w-full flex-1 bg-white" /><footer className="flex shrink-0 flex-wrap items-center gap-3 border-t border-line px-4 pt-3 pb-[max(.75rem,env(safe-area-inset-bottom))]"><a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-12 flex-1 items-center justify-center rounded-xl border border-line px-3 text-sm font-semibold">Abrir aparte</a><a href={url} download={`COT-${shortId(quoteId)}${issued ? "" : "-borrador"}.pdf`} className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-brand-950 px-3 text-sm font-bold text-white"><Download size={17} />Descargar</a></footer></>}
      </div>
    </dialog>
  </div>;
}
