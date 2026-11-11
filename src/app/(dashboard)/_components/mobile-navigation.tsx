"use client";

import { Grid2X2, Menu, X } from "lucide-react";
import { BrandLogo } from "@/app/_components/brand-logo";
import { useEffect, useId, useRef, useState } from "react";
import { DashboardNavigation } from "./dashboard-navigation";
import { hiddenPendingCount, type PendingCounts } from "@/domain/operations/pending-counts";
import { mobileNavigationItems } from "./navigation";
import { PendingBadge } from "./pending-badge";

export function MobileNavigation({ bottom = false, active = false, pendingCounts }: { bottom?: boolean; active?: boolean; pendingCounts: PendingCounts }) {
  const hiddenCount = hiddenPendingCount(pendingCounts, mobileNavigationItems.map(item => item.href));
  const [open, setOpen] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const dialogId = useId();

  useEffect(() => {
    if (!open) return;

    const dialog = dialogRef.current;
    if (!dialog) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialog.showModal();
    closeRef.current?.focus();

    const desktop = window.matchMedia("(min-width: 64rem)");
    function closeOnDesktop() {
      if (desktop.matches) dialog?.close();
    }
    closeOnDesktop();
    desktop.addEventListener("change", closeOnDesktop);

    return () => {
      desktop.removeEventListener("change", closeOnDesktop);
      document.body.style.overflow = previousOverflow;
      if (dialog.open) dialog.close();
    };
  }, [open]);

  return (
    <>
      <button
        type="button"
        aria-label={`Abrir menú de navegación${hiddenCount ? `, ${hiddenCount} pendientes en otras secciones` : ""}`}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={dialogId}
        onClick={() => setOpen(true)}
        className={bottom ? `flex min-h-14 w-full flex-col items-center justify-center gap-1 rounded-xl text-[11px] font-semibold ${active ? "bg-brand-50 text-brand-800" : "text-muted"}` : "grid size-11 shrink-0 place-items-center rounded-xl border border-line text-brand-950 transition hover:bg-brand-50 lg:hidden"}
      >
        <span className="relative"><span className="absolute -top-2 left-3"><PendingBadge count={hiddenCount} /></span>{bottom ? <Grid2X2 aria-hidden="true" className="size-5" /> : <Menu aria-hidden="true" className="size-5" />}</span>
        {bottom ? <span>Más</span> : null}
      </button>
      <dialog
        ref={dialogRef}
        id={dialogId}
        aria-labelledby={titleId}
        onClose={() => setOpen(false)}
        onClick={(event) => {
          if (event.target === event.currentTarget) event.currentTarget.close();
        }}
        className="mobile-navigation m-0 h-dvh max-h-none w-full max-w-none border-0 bg-transparent p-0 text-white backdrop:bg-brand-950/60 backdrop:backdrop-blur-sm"
      >
        <div className="flex h-full w-[calc(100%_-_3rem)] max-w-80 flex-col overflow-y-auto overscroll-contain bg-brand-950 px-4 pt-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl">
          <div className="flex shrink-0 items-center justify-between gap-3">
            <BrandLogo inverse className="h-12 w-auto object-contain" />
            <button
              ref={closeRef}
              type="button"
              aria-label="Cerrar menú de navegación"
              onClick={() => dialogRef.current?.close()}
              className="grid size-11 shrink-0 place-items-center rounded-xl border border-white/15 hover:bg-white/10"
            >
              <X aria-hidden="true" className="size-5" />
            </button>
          </div>
          <h2 id={titleId} className="mt-6 text-xs font-semibold uppercase tracking-widest text-sky-100/60">
            Menú de navegación
          </h2>
          <DashboardNavigation variant="mobile" pendingCounts={pendingCounts} onNavigate={() => dialogRef.current?.close()} />
        </div>
      </dialog>
    </>
  );
}
