import type { Metadata } from "next";
import { ArrowDown, Sparkles } from "lucide-react";
import { getPrisma } from "@/db/client";
import { getPrimaryBusiness } from "@/db/primary-business";
import { formatMoney } from "@/domain/operations/format";
import { CatalogHeader } from "./_components/catalog-header";
import { CatalogBrowser } from "./_components/catalog-browser";

export const metadata: Metadata = { title: "Productos", description: "Descubre productos impresos en 3D, encuentra tu favorito y solicita una cotización personalizada con Nexus 3D." };

export default async function PublicProductsPage() {
  const business = await getPrimaryBusiness();
  const products = business ? await getPrisma().product.findMany({
    where: { businessId: business.id, isActive: true, isPublished: true },
    include: { images: { orderBy: { position: "asc" }, take: 1 } },
    orderBy: [{ category: "asc" }, { name: "asc" }],
  }) : [];

  return <main className="min-h-screen bg-canvas">
    <CatalogHeader />
    <div className="mx-auto max-w-7xl px-4 pb-12 sm:px-8">
      <section className="catalog-intro relative my-5 overflow-hidden rounded-3xl px-5 py-6 text-white sm:my-8 sm:px-10 sm:py-12">
        <div className="relative z-10 max-w-xl">
          <p className="flex items-center gap-2 text-xs font-semibold text-sky-200"><Sparkles aria-hidden="true" className="size-4" />Diseño · Impresión 3D · Personalización</p>
          <h1 className="mt-3 text-[1.75rem] font-semibold tracking-tight sm:text-5xl">Pequeños detalles.<br />Grandes ideas.</h1>
          <p className="mt-3 max-w-md text-sm leading-6 text-sky-100/85 sm:text-base">Piezas para tu espacio, para regalar o personalizar a tu manera.</p>
          <a href="#explorar" className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-full bg-white px-5 text-sm font-bold text-[#00314f]">Encontrar mi favorito<ArrowDown aria-hidden="true" className="size-4" /></a>
        </div>
      </section>
      <CatalogBrowser products={products.map(product => ({
        id: product.id, slug: product.slug!, name: product.name, category: product.category,
        publicDescription: product.publicDescription,
        price: formatMoney((product.manualPrice ?? product.suggestedPrice).toString(), business?.currencyCode ?? "MXN"),
        image: product.images[0] ? { url: product.images[0].publicUrl, alt: product.images[0].altText ?? product.name } : null,
      }))} />
      <section className="mt-12 rounded-3xl border border-line bg-surface p-6 sm:p-8"><p className="section-kicker">A tu medida</p><h2 className="mt-2 text-xl font-semibold">Tu idea, tu acabado, tu pieza.</h2><p className="mt-3 max-w-2xl text-sm leading-6 text-muted">Cotiza un producto directamente o reúne varios en tu lista de cotización. Revisaremos cantidades, material y personalización antes de confirmar el precio. Solicitar una cotización no te compromete a comprar.</p></section>
    </div>
    <footer className="border-t border-line px-4 py-6 text-center text-xs text-muted">© Nexus 3D · Ideas que toman forma</footer>
  </main>;
}
