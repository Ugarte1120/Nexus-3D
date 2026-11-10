"use client";

import Image from "next/image";
import { ChevronLeft, ChevronRight, Expand, PackageSearch, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

type GalleryImage = { id: string; url: string; alt: string };

export function ProductGallery({ images, name }: { images: GalleryImage[]; name: string }) {
  const [active, setActive] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const track = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (!expanded) return;
    const element = dialog.current;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    element?.showModal();
    return () => { document.body.style.overflow = previous; if (element?.open) element.close(); };
  }, [expanded]);

  function goTo(index: number) {
    const next = (index + images.length) % images.length;
    track.current?.scrollTo({ left: next * track.current.clientWidth, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }

  if (!images.length) return <div className="flex aspect-square flex-col items-center justify-center gap-4 rounded-3xl bg-brand-50 text-brand-700"><PackageSearch aria-hidden="true" className="size-14" /><p className="text-sm">Fotografías próximamente</p></div>;

  return <section aria-label={`Fotografías de ${name}`} className="min-w-0">
    <div className="relative overflow-hidden rounded-3xl border border-line bg-surface">
      <div ref={track} onScroll={event => {
        const element = event.currentTarget;
        setActive(Math.max(0, Math.min(images.length - 1, Math.round(element.scrollLeft / element.clientWidth))));
      }} className="gallery-track flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain" tabIndex={0} aria-label="Galería desplazable de fotografías">
        {images.map((image, index) => <div key={image.id} className="relative aspect-square w-full shrink-0 snap-center">
          <Image src={image.url} alt={image.alt} fill priority={index === 0} sizes="(max-width: 1024px) 100vw, 55vw" className="object-contain p-3 sm:p-6" />
        </div>)}
      </div>
      <button type="button" onClick={() => setExpanded(true)} aria-label="Ampliar fotografía" className="absolute top-3 right-3 grid size-11 place-items-center rounded-full border border-line bg-surface/95 text-ink"><Expand aria-hidden="true" className="size-5" /></button>
      {images.length > 1 && <>
        <button type="button" onClick={() => goTo(active - 1)} aria-label="Fotografía anterior" className="absolute bottom-3 left-3 grid size-11 place-items-center rounded-full border border-line bg-surface/95"><ChevronLeft aria-hidden="true" className="size-5" /></button>
        <p aria-live="polite" aria-atomic="true" className="pointer-events-none absolute bottom-5 left-1/2 -translate-x-1/2 rounded-full bg-surface/95 px-3 py-1 text-xs font-semibold">{active + 1} / {images.length}</p>
        <button type="button" onClick={() => goTo(active + 1)} aria-label="Fotografía siguiente" className="absolute right-3 bottom-3 grid size-11 place-items-center rounded-full border border-line bg-surface/95"><ChevronRight aria-hidden="true" className="size-5" /></button>
      </>}
    </div>
    {images.length > 1 && <div className="mt-3 flex gap-2 overflow-x-auto pb-1" aria-label="Elegir fotografía">
      {images.map((image, index) => <button key={image.id} type="button" aria-label={`Ver fotografía ${index + 1}`} aria-pressed={active === index} onClick={() => goTo(index)} className={`relative size-16 shrink-0 overflow-hidden rounded-xl border-2 bg-surface ${active === index ? "border-brand-500" : "border-transparent"}`}><Image src={image.url} alt="" fill sizes="64px" className="object-contain p-1" /></button>)}
    </div>}
    <dialog ref={dialog} onClose={() => setExpanded(false)} onClick={event => { if (event.target === event.currentTarget) event.currentTarget.close(); }} aria-label={`Fotografía ampliada de ${name}`} className="gallery-dialog fixed inset-0 m-auto h-[85dvh] max-h-none w-[95vw] max-w-5xl overflow-hidden rounded-2xl border border-line bg-surface p-0 text-ink backdrop:bg-black/80">
      <div className="relative h-full"><Image src={images[active].url} alt={images[active].alt} fill sizes="95vw" className="object-contain p-4" /><button type="button" autoFocus onClick={() => dialog.current?.close()} aria-label="Cerrar fotografía" className="absolute top-3 right-3 grid size-11 place-items-center rounded-full border border-line bg-surface"><X aria-hidden="true" className="size-5" /></button></div>
    </dialog>
  </section>;
}
