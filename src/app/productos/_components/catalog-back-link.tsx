import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export function CatalogBackLink() {
  return <Link href="/productos" aria-label="Volver al catálogo" className="inline-flex size-11 shrink-0 items-center justify-center rounded-full text-brand-800 transition hover:bg-brand-50 focus-visible:outline-offset-2"><ArrowLeft aria-hidden="true" className="size-5" /></Link>;
}
