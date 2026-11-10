import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ThemeSelect } from "@/app/_components/theme-control";
import { getPrisma } from "@/db/client";
import { getPrimaryBusiness } from "@/db/primary-business";
import { formatMoney } from "@/domain/operations/format";

export const metadata: Metadata = { title: "Productos | Nexus 3D", description: "Explora productos fabricados por Nexus 3D y solicita una cotización personalizada." };

export default async function PublicProductsPage(){
  const business=await getPrimaryBusiness();
  const products=business?await getPrisma().product.findMany({where:{businessId:business.id,isActive:true,isPublished:true},include:{images:{orderBy:{position:"asc"},take:1}},orderBy:[{category:"asc"},{name:"asc"}]}):[];
  return <main className="min-h-screen bg-canvas"><header className="border-b border-line bg-surface"><div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-5 py-5 md:px-8"><Link href="/productos" className="text-xl font-extrabold text-brand-950">Nexus 3D</Link><span className="text-sm text-muted">Catálogo de productos</span><ThemeSelect /></div></header>
    <section className="hero-panel text-white"><div className="mx-auto max-w-7xl px-5 py-14 md:px-8 md:py-20"><p className="text-xs font-bold uppercase tracking-[0.2em] text-sky-200">Fabricación 3D</p><h1 className="mt-4 max-w-3xl text-4xl font-semibold tracking-[-0.04em] md:text-5xl">Ideas fabricadas con costos claros y atención personalizada.</h1><p className="mt-5 max-w-2xl text-base leading-7 text-sky-100/75">Explora lo que fabricamos. Los precios son referencias iniciales y confirmaremos cada solicitud según cantidad, material y acabado.</p></div></section>
    <div className="mx-auto max-w-7xl px-5 py-10 md:px-8"><div className="mb-6"><p className="section-kicker">Disponibles</p><h2 className="mt-2 text-2xl font-semibold">Nuestros productos</h2></div>{products.length?<section className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{products.map(product=><Link key={product.id} href={`/productos/${product.slug}`} className="surface-card group overflow-hidden"><div className="relative aspect-[4/3] bg-brand-50">{product.images[0]?<Image src={product.images[0].publicUrl} alt={product.images[0].altText??product.name} fill sizes="(max-width: 640px) 100vw, 33vw" className="object-cover transition duration-300 group-hover:scale-[1.03]"/>:<div className="grid h-full place-items-center font-semibold text-brand-700">Nexus 3D</div>}</div><div className="p-5"><p className="section-kicker">{product.category}</p><h3 className="mt-2 text-lg font-semibold group-hover:text-brand-700">{product.name}</h3><p className="mt-2 line-clamp-3 text-sm leading-6 text-muted">{product.publicDescription}</p><p className="mt-4 text-xl font-bold text-brand-800">Desde {formatMoney(product.suggestedPrice.toString(),business?.currencyCode??"MXN")}</p></div></Link>)}</section>:<section className="surface-card p-12 text-center"><h2 className="text-lg font-semibold">Próximamente</h2><p className="mt-2 text-sm text-muted">Estamos preparando el catálogo público.</p></section>}</div>
    <footer className="border-t border-line bg-surface"><div className="mx-auto max-w-7xl px-5 py-6 text-sm text-muted md:px-8">© Nexus 3D · Fabricación y soluciones impresas en 3D</div></footer>
  </main>;
}
