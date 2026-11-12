"use client";

import { useRef, useState } from "react";
import { ArrowRight, MessageCircle } from "lucide-react";
import { QuoteRequestForm } from "../quote-request-form";

export function ProductInquiry({ productId, productName, price }: { productId: string; productName: string; price: string }) {
  const details = useRef<HTMLDetailsElement>(null);
  const [expanded, setExpanded] = useState(false);
  function openInquiry() {
    if (!details.current) return;
    details.current.open = true;
    details.current.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
    details.current.querySelector<HTMLInputElement>('input[name="name"]')?.focus({ preventScroll: true });
  }

  return <>
    <details ref={details} id="consulta" onToggle={event => setExpanded(event.currentTarget.open)} className="group scroll-mt-24 rounded-2xl border border-line bg-surface">
      <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 rounded-2xl bg-brand-950 px-5 py-4 text-sm font-bold text-white [&::-webkit-details-marker]:hidden"><span className="flex items-center gap-2"><MessageCircle aria-hidden="true" className="size-5" />Cotizar solo este producto</span><ArrowRight aria-hidden="true" className="size-4 transition group-open:rotate-90" /></summary>
      <div className="p-4 sm:p-6"><QuoteRequestForm productId={productId} productName={productName} /></div>
    </details>
    <p className="mt-3 text-center text-xs leading-5 text-muted">Sin compromiso de compra. Confirmaremos los detalles contigo.</p>
    <div className={`mobile-bottom-bar fixed inset-x-0 bottom-0 z-40 items-center justify-between gap-3 border-t border-line bg-surface/95 px-4 pt-3 pb-[max(.75rem,env(safe-area-inset-bottom))] backdrop-blur-xl lg:hidden ${expanded ? "hidden" : "flex"}`}>
      <div><p className="text-[11px] text-muted">Precio desde</p><p className="text-base font-bold text-brand-800">{price}</p></div>
      <button type="button" onClick={openInquiry} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-brand-950 px-5 text-sm font-bold text-white">Cotizar esta pieza<ArrowRight aria-hidden="true" className="size-4" /></button>
    </div>
  </>;
}
