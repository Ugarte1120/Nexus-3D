import Link from "next/link";
import { ThemeSelect } from "@/app/_components/theme-control";
import { BrandLogo } from "@/app/_components/brand-logo";
import { QuoteListLink } from "./quote-list-controls";
import { CatalogBackLink } from "./catalog-back-link";

export function CatalogHeader({ showBack = false }: { showBack?: boolean }) {
  return <header className="sticky top-0 z-30 border-b border-line bg-surface/95 backdrop-blur-xl">
    <div className="mx-auto flex min-h-18 max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-2 sm:gap-4 sm:px-8">
      <div className="flex min-w-0 items-center gap-1 sm:gap-3">
        {showBack && <CatalogBackLink />}
        <Link href="/productos" aria-label="Nexus 3D · Ir al catálogo"><BrandLogo className="h-auto w-20 sm:h-11 sm:w-auto" /></Link>
      </div>
      <div className="flex items-center gap-1 sm:gap-3"><ThemeSelect publicCatalog /><QuoteListLink /></div>
    </div>
  </header>;
}
