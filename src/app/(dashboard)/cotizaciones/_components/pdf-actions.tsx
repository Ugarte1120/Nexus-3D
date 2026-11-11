"use client";

import { useEffect, useRef, useState } from "react";
import { Download, Eye, X } from "lucide-react";
import { shortId } from "@/domain/operations/format";

export function PdfActions({ quoteId, disabled, issued }: { quoteId: string; disabled: boolean; issued: boolean }) {
  const [url, setUrl] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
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
      } else dialog.current?.showModal();
    } catch (error) { setError(error instanceof Error ? error.message : "No se pudo generar el PDF."); }
    finally { setPending(false); }
  }
  return <div className="space-y-2">
    <div className="grid grid-cols-2 gap-2">
      <button type="button" disabled={disabled || pending} onClick={() => load(false)} className="flex min-h-12 items-center justify-center gap-2 rounded-xl border border-line px-3 text-sm font-semibold disabled:opacity-50"><Eye size={17} />Vista previa</button>
      <button type="button" disabled={disabled || pending} onClick={() => load(true)} className="flex min-h-12 items-center justify-center gap-2 rounded-xl border border-line px-3 text-sm font-semibold disabled:opacity-50"><Download size={17} />PDF</button>
    </div>
    <p className="text-xs leading-5 text-muted">{pending ? "Preparando documento…" : disabled ? "Guarda los cambios antes de generar el PDF." : issued ? "Documento original conservado. Descárgalo y compártelo con el cliente; descargar no cambia el estado." : "Vista previa del borrador. Genera el PDF definitivo cuando termines de revisar la propuesta."}</p>
    {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
    <dialog ref={dialog} aria-labelledby="pdf-preview-title" className="m-auto w-[calc(100%-1rem)] max-w-5xl rounded-2xl border border-line bg-surface p-4 text-ink backdrop:bg-black/60" onClick={event => { if (event.target === event.currentTarget) dialog.current?.close(); }}>
      <div className="mb-3 flex items-center justify-between gap-3"><h3 id="pdf-preview-title" className="font-semibold">Cotización COT-{shortId(quoteId)}</h3><button type="button" aria-label="Cerrar vista previa" onClick={() => dialog.current?.close()} className="grid size-11 place-items-center rounded-xl border border-line"><X size={20} /></button></div>
      {url && <><iframe title="Vista previa de la cotización" src={url} className="h-[70dvh] w-full rounded-lg bg-white" /><a href={url} download={`COT-${shortId(quoteId)}.pdf`} className="mt-3 inline-flex min-h-12 items-center gap-2 rounded-xl bg-brand-950 px-5 text-sm font-bold text-white"><Download size={17} />Descargar PDF</a></>}
    </dialog>
  </div>;
}
