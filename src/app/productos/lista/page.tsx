import type { Metadata } from "next";
import { CatalogHeader } from "../_components/catalog-header";
import { QuoteList } from "../_components/quote-list";

export const metadata: Metadata = { title: "Lista de cotización", robots: { index: false, follow: false } };

export default function QuoteListPage() {
  return <main className="min-h-screen bg-canvas"><CatalogHeader showBack /><div className="mx-auto max-w-4xl px-4 py-8 sm:px-8"><p className="section-kicker">Sin compromiso de compra</p><h1 className="mt-2 min-w-0 text-3xl font-semibold">Mi lista de cotización</h1><p className="mt-3 text-sm leading-6 text-muted">Reúne tus productos y dinos qué necesitas. Esta solicitud no genera una compra. Te contactaremos para confirmar detalles y precios.</p><QuoteList /></div></main>;
}
