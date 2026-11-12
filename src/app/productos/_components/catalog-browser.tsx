"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, PackageSearch, Search, SlidersHorizontal, X } from "lucide-react";
import { useState } from "react";
import { filterProducts } from "@/domain/catalog/filter-products";
import { AddToQuoteList } from "./quote-list-controls";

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
  const categories = [...new Set(products.map(product => product.category))];
  const visible = filterProducts(products, query, category);
  function reset() { setQuery(""); setCategory(null); }

  return <section id="explorar" className="scroll-mt-24">
    <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div><p className="section-kicker">Encuentra tu próxima idea</p><h2 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">Explora el catálogo</h2></div>
      <div className="relative w-full sm:max-w-sm">
        <Search aria-hidden="true" className="pointer-events-none absolute top-3.5 left-4 size-5 text-muted" />
        <label htmlFor="catalog-search" className="sr-only">Buscar productos</label>
        <input id="catalog-search" type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="¿Qué estás buscando?" className="h-12 w-full rounded-2xl border border-line bg-surface pr-4 pl-12 text-base outline-none focus:border-brand-500" />
      </div>
    </div>
    {categories.length > 0 && <div aria-label="Filtrar por categoría" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-3 sm:mx-0 sm:px-0">
      {[null, ...categories].map(value => <button key={value ?? "all"} type="button" aria-pressed={category === value} onClick={() => setCategory(value)} className={`min-h-11 shrink-0 rounded-full border px-4 text-sm font-semibold transition ${category === value ? "border-brand-950 bg-brand-950 text-white" : "border-line bg-surface text-muted hover:border-brand-300"}`}>{value ?? "Todos"}</button>)}
    </div>}
    <p role="status" className="my-4 text-sm text-muted">{visible.length} {visible.length === 1 ? "producto" : "productos"}{category ? ` en ${category}` : " para descubrir"}</p>
    {visible.length ? <div className="grid grid-cols-2 gap-x-3 gap-y-7 sm:gap-6 lg:grid-cols-3 xl:grid-cols-4">
      {visible.map(product => <article key={product.id} className="min-w-0"><Link href={`/productos/${product.slug}`} className="group block rounded-2xl focus-visible:outline-offset-4">
        <div className="relative aspect-square overflow-hidden rounded-2xl border border-line/60 bg-brand-50">
          {product.image ? <Image src={product.image.url} alt={product.image.alt} fill sizes="(max-width: 640px) 50vw, (max-width: 1024px) 50vw, 25vw" className="object-contain p-2 transition duration-300 group-hover:scale-105" /> : <div className="flex h-full flex-col items-center justify-center gap-3 p-3 text-center text-brand-700"><PackageSearch aria-hidden="true" className="size-9 opacity-60" /><span className="text-xs">Imagen próximamente</span></div>}
          <span className="absolute right-2 bottom-2 grid size-8 place-items-center rounded-full bg-surface/95 text-brand-800 sm:size-10"><ArrowUpRight aria-hidden="true" className="size-4" /></span>
        </div>
        <div className="px-1 pt-3"><p className="text-[11px] font-semibold text-muted">{product.category}</p><h3 className="mt-1 text-sm font-semibold leading-5 text-ink group-hover:text-brand-700 sm:text-base">{product.name}</h3><p className="mt-2 text-sm font-bold text-brand-800 sm:text-base"><span className="font-normal text-muted">Desde </span>{product.price}</p></div>
      </Link><AddToQuoteList product={{ id: product.id, name: product.name, slug: product.slug }} /></article>)}
    </div> : <div className="rounded-3xl border border-dashed border-line bg-surface px-5 py-14 text-center">
      <SlidersHorizontal aria-hidden="true" className="mx-auto size-8 text-brand-700" />
      <h3 className="mt-4 text-lg font-semibold">{products.length ? "No encontramos coincidencias" : "Estamos preparando nuevas ideas"}</h3>
      <p className="mt-2 text-sm text-muted">{products.length ? "Prueba otro nombre o explora todas las categorías." : "Pronto podrás descubrir nuestros productos aquí."}</p>
      {products.length > 0 && <button type="button" onClick={reset} className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-full bg-brand-50 px-5 text-sm font-semibold text-brand-800"><X aria-hidden="true" className="size-4" />Limpiar filtros</button>}
    </div>}
  </section>;
}
