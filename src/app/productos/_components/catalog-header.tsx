import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { BrandLogo } from "@/app/_components/brand-logo";

export function CatalogHeader({ back = false }: { back?: boolean }) {
  return <header className="sticky top-0 z-30 border-b border-line bg-surface/95 backdrop-blur-xl">
    <div className="mx-auto flex min-h-18 max-w-7xl items-center justify-between gap-4 px-4 sm:px-8">
      <Link href="/productos" aria-label="Nexus 3D · Ir al catálogo"><BrandLogo className="h-11 w-auto" /></Link>
      {back ? <Link href="/productos" className="inline-flex min-h-11 items-center gap-2 rounded-full px-3 text-sm font-semibold text-brand-800 hover:bg-brand-50"><ArrowLeft aria-hidden="true" className="size-4" />Catálogo</Link>
        : <span className="rounded-full bg-brand-50 px-3 py-2 text-xs font-semibold text-brand-800">Hecho en 3D, para ti</span>}
    </div>
  </header>;
}
