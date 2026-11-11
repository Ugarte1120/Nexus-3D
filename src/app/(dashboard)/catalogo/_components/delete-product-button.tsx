"use client";

import { Trash2, TriangleAlert, X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { createPortal, useFormStatus } from "react-dom";
import { deleteProduct } from "../actions";

type DeleteProductButtonProps = {
  productId: string;
  productName: string;
};

function ConfirmDeleteButton() {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending}
      className="inline-flex min-w-40 items-center justify-center gap-2 rounded-xl bg-danger-solid px-4 py-2.5 text-sm font-bold text-white transition hover:bg-danger-solid-hover focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-red-100 disabled:cursor-wait disabled:opacity-60"
    >
      <Trash2 aria-hidden="true" className="size-4" strokeWidth={2} />
      {pending ? "Eliminando…" : "Eliminar producto"}
    </button>
  );
}

export function DeleteProductButton({
  productId,
  productName,
}: DeleteProductButtonProps) {
  const [open, setOpen] = useState(false);
  const titleId = useId();
  const descriptionId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);

  function closeModal() {
    setOpen(false);
    requestAnimationFrame(() => triggerRef.current?.focus());
  }

  useEffect(() => {
    if (!open) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    cancelRef.current?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        closeModal();
        return;
      }
      if (event.key !== "Tab") return;

      const focusable = Array.from(
        dialogRef.current?.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ) ?? [],
      );
      if (!focusable.length) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={`Eliminar ${productName}`}
        title="Eliminar producto"
        onClick={() => setOpen(true)}
        className="grid size-11 shrink-0 place-items-center rounded-lg border border-red-200 bg-red-50 text-red-600 shadow-sm transition hover:border-red-300 hover:bg-red-100 hover:text-red-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-red-100 sm:size-8"
      >
        <Trash2 aria-hidden="true" className="size-4" strokeWidth={2} />
      </button>

      {open
        ? createPortal(
            <div
              className="fixed inset-0 z-[100] grid place-items-center bg-brand-950/65 px-4 py-8 backdrop-blur-sm"
              onMouseDown={(event) => {
                if (event.target === event.currentTarget) closeModal();
              }}
            >
              <div
                ref={dialogRef}
                role="alertdialog"
                aria-modal="true"
                aria-labelledby={titleId}
                aria-describedby={descriptionId}
                className="w-full max-w-md overflow-hidden rounded-2xl border border-line bg-surface shadow-2xl shadow-brand-950/30"
              >
                <div className="flex items-start justify-between gap-4 border-b border-line px-6 py-5">
                  <div className="flex items-center gap-3">
                    <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-red-50 text-red-600 ring-1 ring-red-100">
                      <TriangleAlert aria-hidden="true" className="size-5" strokeWidth={2} />
                    </span>
                    <div>
                      <p className="text-xs font-bold uppercase tracking-[0.16em] text-red-600">Confirmar eliminación</p>
                      <h2 id={titleId} className="mt-1 text-xl font-semibold text-ink">¿Eliminar producto?</h2>
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label="Cerrar confirmación"
                    onClick={closeModal}
                    className="grid size-9 shrink-0 place-items-center rounded-lg text-muted transition hover:bg-canvas hover:text-ink focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-100"
                  >
                    <X aria-hidden="true" className="size-5" strokeWidth={2} />
                  </button>
                </div>

                <div className="px-6 py-5">
                  <p id={descriptionId} className="text-sm leading-6 text-muted">
                    Estás por eliminar <strong className="font-semibold text-ink">{productName}</strong> del catálogo. Dejará de estar disponible para nuevas ventas y ya no aparecerá publicado.
                  </p>
                  <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-5 text-amber-900">
                    Las cotizaciones y pedidos existentes conservarán su información histórica.
                  </div>
                </div>

                <form action={deleteProduct} className="flex flex-col-reverse gap-3 border-t border-line bg-canvas/60 px-6 py-4 sm:flex-row sm:justify-end">
                  <input type="hidden" name="productId" value={productId} />
                  <button
                    ref={cancelRef}
                    type="button"
                    onClick={closeModal}
                    className="rounded-xl border border-line bg-surface px-4 py-2.5 text-sm font-semibold text-ink transition hover:bg-canvas focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-100"
                  >
                    Cancelar
                  </button>
                  <ConfirmDeleteButton />
                </form>
              </div>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
