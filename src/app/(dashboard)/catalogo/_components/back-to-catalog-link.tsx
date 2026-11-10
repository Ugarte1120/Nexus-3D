import { ArrowLeft } from "lucide-react";
import Link from "next/link";

export function BackToCatalogLink() {
  return (
    <Link
      href="/catalogo"
      className="group inline-flex w-fit items-center gap-2 rounded-xl border border-line bg-surface px-3.5 py-2 text-sm font-semibold text-brand-800 shadow-sm shadow-brand-950/5 transition hover:border-brand-300 hover:bg-brand-50 hover:text-brand-950"
    >
      <ArrowLeft
        aria-hidden="true"
        className="size-4 transition-transform group-hover:-translate-x-0.5"
        strokeWidth={2}
      />
      Volver al catálogo
    </Link>
  );
}
