"use client";

import { useId, useRef, useState, type ReactNode } from "react";
import { ArrowLeftRight, Plus, X } from "lucide-react";

export function InventoryWorkspace({ children, materialForm, movementForm }: { children: ReactNode; materialForm: ReactNode; movementForm: ReactNode }) {
  const [active, setActive] = useState<"material" | "movement" | null>(null);
  const id = useId();
  const materialButton = useRef<HTMLButtonElement>(null);
  const movementButton = useRef<HTMLButtonElement>(null);
  const materialHeading = useRef<HTMLHeadingElement>(null);
  const movementHeading = useRef<HTMLHeadingElement>(null);
  function open(panel: "material" | "movement") {
    setActive(panel);
    requestAnimationFrame(() => (panel === "material" ? materialHeading : movementHeading).current?.focus());
  }
  function close() {
    setActive(null);
    (active === "material" ? materialButton : movementButton).current?.focus();
  }
  return <div className="space-y-5">
    <div className="flex flex-col gap-3 sm:flex-row">
      <button ref={movementButton} type="button" aria-expanded={active === "movement"} aria-controls={`${id}-movement`} onClick={() => active === "movement" ? close() : open("movement")} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-brand-950 px-5 py-3 text-sm font-semibold text-white"><ArrowLeftRight aria-hidden="true" className="size-5" />Registrar movimiento</button>
      <button ref={materialButton} type="button" aria-expanded={active === "material"} aria-controls={`${id}-material`} onClick={() => active === "material" ? close() : open("material")} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-line bg-surface px-5 py-3 text-sm font-semibold text-brand-800"><Plus aria-hidden="true" className="size-5" />Nuevo material</button>
    </div>
    {/* Keep forms mounted so switching panels never discards unfinished input. */}
    <section id={`${id}-material`} hidden={active !== "material"} aria-labelledby={`${id}-material-title`} className="surface-card p-4 sm:p-6">
      <div className="flex items-center justify-between gap-3"><h2 ref={materialHeading} id={`${id}-material-title`} tabIndex={-1} className="section-title scroll-mt-24">Nuevo material</h2><button type="button" onClick={close} className="inline-flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm font-semibold text-muted"><X aria-hidden="true" className="size-4" />Cerrar</button></div>
      {materialForm}
    </section>
    <section id={`${id}-movement`} hidden={active !== "movement"} aria-labelledby={`${id}-movement-title`} className="surface-card p-4 sm:p-6">
      <div className="flex items-center justify-between gap-3"><h2 ref={movementHeading} id={`${id}-movement-title`} tabIndex={-1} className="section-title scroll-mt-24">Registrar movimiento</h2><button type="button" onClick={close} className="inline-flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm font-semibold text-muted"><X aria-hidden="true" className="size-4" />Cerrar</button></div>
      {movementForm}
    </section>
    {children}
  </div>;
}
