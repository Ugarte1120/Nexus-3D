import type { Metadata } from "next";
import { CatalogHeader } from "../_components/catalog-header";
import { QuoteList } from "../_components/quote-list";
import { CatalogBackLink } from "../_components/catalog-back-link";

export const metadata: Metadata = { title: "Lista de cotización", robots: { index: false, follow: false } };

export default function QuoteListPage() {
  return <main className="min-h-screen bg-canvas"><CatalogHeader /><div className="mx-auto max-w-4xl px-4 py-8 sm:px-8"><p className="section-kicker">Sin compromiso de compra</p><div className="mt-2 flex items-center gap-2"><CatalogBackLink /><h1 className="min-w-0 text-3xl font-semibold">Mi lista de cotización</h1></div><p className="mt-3 text-sm leading-6 text-muted">Reúne tus productos y dinos qué necesitas. Esta solicitud no genera una compra. Te contactaremos para confirmar detalles y precios.</p><QuoteList /></div></main>;
}
