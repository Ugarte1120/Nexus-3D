"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Lightbulb, PackageSearch, Search, SlidersHorizontal, X } from "lucide-react";
import { useState } from "react";
import { filterProducts } from "@/domain/catalog/filter-products";
import { paginateProducts } from "@/domain/catalog/paginate-products";
import { AddToQuoteList } from "./quote-list-controls";
import { CustomIdeaDialog } from "./custom-idea-dialog";

export type CatalogProduct = {
  id: string;
  slug: string;
  name: string;
  category: string;
  publicDescription: string | null;
  price: string;
  image: { url: string; alt: string } | null;
};

export function CatalogBrowser({ products }: { products: CatalogProduct[] }) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [sharingIdea, setSharingIdea] = useState(false);
  const categories = [...new Set(products.map(product => product.category))];
  const visible = filterProducts(products, query, category);
  const pagination = paginateProducts(visible, page);
  function reset() { setQuery(""); setCategory(null); setPage(1); }
  function goToPage(next: number) {
    setPage(next);
    document.getElementById("catalog-results")?.focus({ preventScroll: true });
    document.getElementById("explorar")?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
  }

  return <section id="explorar" className="scroll-mt-24">
    <div className="mb-5"><p className="section-kicker">Encuentra tu próxima idea</p><h2 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">Explora el catálogo</h2></div>
    <div role="group" aria-label="Buscar y filtrar productos" className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="relative min-w-0 w-full sm:flex-1">
        <label htmlFor="catalog-search" className="mb-2 block text-sm font-semibold">Buscar</label>
        <div className="relative">
        <Search aria-hidden="true" className="pointer-events-none absolute top-3.5 left-4 size-5 text-muted" />
        <input id="catalog-search" type="search" value={query} onChange={event => { setQuery(event.target.value); setPage(1); }} placeholder="¿Qué estás buscando?" className="h-12 w-full rounded-2xl border border-line bg-surface pr-4 pl-12 text-base outline-none focus:border-brand-500" />
        </div>
      </div>
    {categories.length > 0 && <div className="w-full sm:w-64 sm:shrink-0">
      <label htmlFor="catalog-category" className="mb-2 block text-sm font-semibold">Filtrar por categoría</label>
      <select id="catalog-category" value={category ?? ""} onChange={event => { setCategory(event.target.value || null); setPage(1); }} className="h-12 w-full rounded-2xl border border-line bg-surface px-4 text-base text-ink transition hover:border-brand-300 focus-visible:outline-2 focus-visible:outline-offset-2">
        <option value="">Todas las categorías</option>
        {categories.map(value => <option key={value} value={value}>{value}</option>)}
      </select>
    </div>}
    </div>
    <div className="mt-4 flex items-start gap-3 rounded-2xl bg-brand-50 px-4 py-3 sm:items-center"><Lightbulb aria-hidden="true" className="mt-1 size-5 shrink-0 text-brand-800 sm:mt-0" /><div className="min-w-0 text-sm sm:flex sm:flex-wrap sm:items-center sm:gap-x-2"><p className="text-muted">¿No encuentras lo que buscas?</p><button type="button" onClick={() => setSharingIdea(true)} className="inline-flex min-h-11 items-center text-left font-semibold text-brand-800 underline decoration-brand-300 underline-offset-4">Comparte tu idea</button></div></div>
    <p id="catalog-results" role="status" tabIndex={-1} className="my-4 rounded text-sm text-muted focus-visible:outline-2 focus-visible:outline-offset-2">{visible.length} {visible.length === 1 ? "producto" : "productos"}{category ? ` en ${category}` : " para descubrir"}{pagination.totalPages > 1 && ` · Mostrando ${pagination.first}–${pagination.last} · Página ${pagination.page} de ${pagination.totalPages}`}</p>
    {visible.length ? <div className="grid grid-cols-2 gap-x-3 gap-y-7 sm:gap-6 lg:grid-cols-3 xl:grid-cols-4">
      {pagination.items.map(product => <article key={product.id} className="min-w-0"><Link href={`/productos/${product.slug}`} className="group block rounded-2xl focus-visible:outline-offset-4">
        <div className="relative aspect-square overflow-hidden rounded-2xl border border-line/60 bg-brand-50">
          {product.image ? <Image src={product.image.url} alt={product.image.alt} fill sizes="(max-width: 640px) 50vw, (max-width: 1024px) 50vw, 25vw" className="object-contain p-2 transition duration-300 group-hover:scale-105" /> : <div className="flex h-full flex-col items-center justify-center gap-3 p-3 text-center text-brand-700"><PackageSearch aria-hidden="true" className="size-9 opacity-60" /><span className="text-xs">Imagen próximamente</span></div>}
          <span className="absolute right-2 bottom-2 grid size-8 place-items-center rounded-full bg-surface/95 text-brand-800 sm:size-10"><ArrowUpRight aria-hidden="true" className="size-4" /></span>
        </div>
        <div className="px-1 pt-3"><p className="text-[11px] font-semibold text-muted">{product.category}</p><h3 className="mt-1 text-sm font-semibold leading-5 text-ink group-hover:text-brand-700 sm:text-base">{product.name}</h3><p className="mt-2 text-sm font-bold text-brand-800 sm:text-base"><span className="font-normal text-muted">Desde </span>{product.price}</p></div>
      </Link><AddToQuoteList product={{ id: product.id, name: product.name, slug: product.slug, image: product.image }} /></article>)}
    </div> : <div className="rounded-3xl border border-dashed border-line bg-surface px-5 py-14 text-center">
      <SlidersHorizontal aria-hidden="true" className="mx-auto size-8 text-brand-700" />
      <h3 className="mt-4 text-lg font-semibold">{products.length ? "No encontramos coincidencias" : "Estamos preparando nuevas ideas"}</h3>
      <p className="mt-2 text-sm text-muted">{products.length ? "Prueba otro nombre o explora todas las categorías." : "Pronto podrás descubrir nuestros productos aquí."}</p>
      {products.length > 0 && <button type="button" onClick={reset} className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-full bg-brand-50 px-5 text-sm font-semibold text-brand-800"><X aria-hidden="true" className="size-4" />Limpiar filtros</button>}
      <div className="mt-5 border-t border-line pt-5"><p className="text-sm text-muted">Podemos ayudarte a crear algo personalizado.</p><button type="button" onClick={() => setSharingIdea(true)} className="mt-3 inline-flex min-h-12 items-center gap-2 rounded-xl bg-brand-950 px-5 text-sm font-bold text-white"><Lightbulb aria-hidden="true" className="size-4" />Compartir mi idea</button></div>
    </div>}
    {pagination.totalPages > 1 && <nav aria-label="Paginación del catálogo" className="mt-8 flex flex-wrap items-center justify-center gap-3">
      <button type="button" disabled={pagination.page === 1} onClick={() => goToPage(pagination.page - 1)} className="inline-flex min-h-11 items-center rounded-xl border border-line bg-surface px-4 text-sm font-semibold text-brand-800 transition hover:bg-brand-50 disabled:cursor-not-allowed disabled:opacity-40">Anterior</button>
      <span className="text-sm text-muted">Página {pagination.page} de {pagination.totalPages}</span>
      <button type="button" disabled={pagination.page === pagination.totalPages} onClick={() => goToPage(pagination.page + 1)} className="inline-flex min-h-11 items-center rounded-xl border border-line bg-surface px-4 text-sm font-semibold text-brand-800 transition hover:bg-brand-50 disabled:cursor-not-allowed disabled:opacity-40">Siguiente</button>
    </nav>}
    {sharingIdea && <CustomIdeaDialog onClose={() => setSharingIdea(false)} />}
  </section>;
}
