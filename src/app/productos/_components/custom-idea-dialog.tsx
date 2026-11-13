"use client";

import { useActionState, useEffect, useId, useRef, useState } from "react";
import { ImagePlus, Lightbulb, Trash2, X } from "lucide-react";
import { RequestConfirmation } from "./request-confirmation";
import { validateIdeaImages } from "@/domain/quotes/custom-idea";
import { submitCustomIdea } from "../idea-actions";
import type { QuoteRequestFormState } from "../actions";

const field = "mt-1 min-h-11 w-full rounded-xl border border-line bg-surface px-3 py-2 text-base focus-visible:outline-2 focus-visible:outline-offset-2";

function ReferencePreview({ file }: { file: File }) {
  const image = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const url = URL.createObjectURL(file);
    if (image.current) image.current.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);
  // Local object URLs cannot be optimized by next/image.
  // eslint-disable-next-line @next/next/no-img-element
  return <img ref={image} alt={`Referencia: ${file.name}`} className="h-24 w-full rounded-lg bg-brand-50 object-contain" />;
}

export function CustomIdeaDialog({ onClose }: { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useId();
  const hint = useId();
  const imageInput = useId();
  const submissionId = useRef<string | null>(null);
  const [files, setFiles] = useState<{ id: string; file: File }[]>([]);
  const [fileError, setFileError] = useState("");
  const [values, setValues] = useState({ name: "", phone: "", email: "", quantity: "1", message: "" });
  const [state, action, pending] = useActionState(async (previous: QuoteRequestFormState, data: FormData) => {
    submissionId.current ??= crypto.randomUUID();
    data.set("submissionId", submissionId.current);
    files.forEach(({ file }) => data.append("references", file));
    try { return await submitCustomIdea(previous, data); }
    catch { return { status: "error" as const, message: "No pudimos enviar tu idea. Inténtalo nuevamente." }; }
  }, {});
  const sent = state.status === "success";

  useEffect(() => {
    const element = dialog.current;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const viewport = window.visualViewport;
    const updateViewport = () => {
      element?.style.setProperty("--idea-height", `${viewport?.height ?? window.innerHeight}px`);
      element?.style.setProperty("--idea-top", `${viewport?.offsetTop ?? 0}px`);
    };
    updateViewport();
    viewport?.addEventListener("resize", updateViewport);
    viewport?.addEventListener("scroll", updateViewport);
    window.addEventListener("resize", updateViewport);
    element?.showModal();
    return () => {
      document.body.style.overflow = overflow;
      viewport?.removeEventListener("resize", updateViewport);
      viewport?.removeEventListener("scroll", updateViewport);
      window.removeEventListener("resize", updateViewport);
      if (element?.open) element.close();
    };
  }, []);

  function update(key: keyof typeof values, value: string) { setValues(current => ({ ...current, [key]: value })); }

  return <dialog ref={dialog} aria-labelledby={heading} aria-describedby={hint} onClose={event => {
    // Strict Mode reopens the dialog before the cleanup's queued close event fires.
    if (!event.currentTarget.open) onClose();
  }} onCancel={event => { if (pending) event.preventDefault(); }} onClick={event => { if (event.target === event.currentTarget && !pending) event.currentTarget.close(); }} className="fixed inset-0 top-[var(--idea-top,0px)] m-0 h-[var(--idea-height,100dvh)] max-h-[var(--idea-height,100dvh)] w-full max-w-none overflow-y-auto overscroll-contain border-0 bg-surface p-0 text-ink backdrop:bg-black/60 sm:top-[calc(var(--idea-top,0px)+var(--idea-height,100dvh)/2)] sm:bottom-auto sm:mx-auto sm:-translate-y-1/2 sm:h-auto sm:max-h-[min(90dvh,var(--idea-height,90dvh))] sm:max-w-xl sm:rounded-3xl sm:border sm:border-line">
    <header className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-line bg-surface px-4 py-2 sm:px-6"><div className="flex items-center gap-2"><Lightbulb aria-hidden="true" className="size-5 text-brand-800" /><h2 id={heading} className="text-lg font-semibold">Comparte tu idea</h2></div><button type="button" disabled={pending} onClick={() => dialog.current?.close()} aria-label="Cerrar formulario de idea" className="grid size-11 shrink-0 place-items-center rounded-full hover:bg-brand-50 disabled:opacity-40"><X aria-hidden="true" className="size-5" /></button></header>
    <div className="px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-6"><p id={hint} className="mb-3 text-sm leading-5 text-muted">Cuéntanos tu idea y te contactaremos para cotizarla, sin compromiso.</p>
      {sent ? <RequestConfirmation idea requestId={state.requestId} phone={values.phone} items={[{ name: "Idea personalizada", quantity: Number(values.quantity), message: values.message }]} referenceCount={files.length}><button type="button" onClick={() => dialog.current?.close()} className="mt-6 min-h-12 rounded-xl bg-brand-950 px-6 font-semibold text-white">Cerrar confirmación</button></RequestConfirmation> : <form action={action} onInvalidCapture={event => { const details = (event.target as HTMLElement).closest("details"); if (details) details.open = true; }}>
        <fieldset disabled={pending} className="min-w-0 space-y-3">
          <div className="absolute -left-[9999px]" aria-hidden="true"><label>Sitio web<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
          <label className="block text-sm font-semibold">Describe tu idea<textarea name="message" required maxLength={2000} rows={3} value={values.message} onChange={event => update("message", event.target.value)} placeholder="Cuéntanos sobre su uso, tamaño, colores, nombres o logotipos." className={field} /></label>
          <div>
            <div className="grid grid-cols-[6.5rem_minmax(0,1fr)] items-end gap-3">
              <label className="block text-sm font-semibold">Cantidad<input aria-label="Cantidad estimada" name="quantity" type="number" inputMode="numeric" required min={1} max={1000000} step={1} value={values.quantity} onChange={event => update("quantity", event.target.value)} className={field} /></label>
              <div className="min-w-0"><p className="text-sm font-semibold">Referencias (opcional)</p><div className="relative mt-1"><input id={imageInput} type="file" accept="image/jpeg,image/png,image/webp" multiple aria-describedby="idea-image-help" onChange={event => {
            const selected = Array.from(event.target.files ?? []);
            event.target.value = "";
            if (!selected.length) return;
            try {
              validateIdeaImages([...files.map(item => item.file), ...selected]);
              setFiles(current => [...current, ...selected.map(file => ({ id: crypto.randomUUID(), file }))]);
              setFileError("");
            } catch (error) { setFileError((error as Error).message); }
          }} className="peer sr-only" /><label htmlFor={imageInput} className="flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-line px-2 text-sm font-semibold text-brand-800 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2"><ImagePlus aria-hidden="true" className="size-4 shrink-0" />Agregar imágenes{files.length > 0 && ` (${files.length})`}</label></div></div>
            </div>
            <p id="idea-image-help" className="mt-2 text-xs leading-4 text-muted">Hasta 3 imágenes JPG, PNG o WebP. Máximo 2 MB en total. Referencias privadas.</p>
            {fileError && <p role="alert" className="mt-2 text-sm text-danger-text">{fileError}</p>}
            {files.length > 0 && <ul aria-label="Referencias seleccionadas" className="mt-3 grid grid-cols-3 gap-2">{files.map(({ id, file }, index) => <li key={id} className="min-w-0 rounded-xl border border-line p-2"><ReferencePreview file={file} /><p className="mt-1 truncate text-xs text-muted">{file.name}</p><button type="button" aria-label={`Eliminar referencia ${index + 1}`} onClick={() => { setFiles(current => current.filter(item => item.id !== id)); setFileError(""); }} className="mt-1 flex min-h-11 w-full items-center justify-center gap-1 text-xs font-semibold text-brand-800"><Trash2 aria-hidden="true" className="size-4" />Quitar</button></li>)}</ul>}
          </div>
          <div className="grid grid-cols-2 gap-3 border-t border-line pt-3">
            <label className="block min-w-0 text-sm font-semibold">Nombre completo *<input name="name" autoComplete="name" required maxLength={140} value={values.name} onChange={event => update("name", event.target.value)} className={field} /></label>
            <label className="block min-w-0 text-sm font-semibold">Teléfono *<input name="phone" type="tel" autoComplete="tel" required maxLength={40} value={values.phone} onChange={event => update("phone", event.target.value)} className={field} /></label>
          </div>
          <details className="rounded-xl border border-line px-3"><summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold text-muted">Agregar correo electrónico (opcional)</summary><label className="mb-3 block text-sm font-semibold">Correo electrónico<input name="email" type="email" autoComplete="email" maxLength={200} value={values.email} onChange={event => update("email", event.target.value)} className={field} /></label></details>
          {state.message && <p role="alert" className="rounded-xl bg-danger-soft p-3 text-sm text-danger-text">{state.message}</p>}
          <button type="submit" disabled={pending} className="min-h-12 w-full rounded-xl bg-brand-950 px-4 py-3 text-sm font-bold text-white disabled:opacity-50">{pending ? "Enviando tu idea…" : "Solicitar cotización de mi idea"}</button>
        </fieldset>
      </form>}
    </div>
  </dialog>;
}
