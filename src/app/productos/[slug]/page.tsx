import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ThemeSelect } from "@/app/_components/theme-control";
import { notFound } from "next/navigation";
import { getPrisma } from "@/db/client";
import { getPrimaryBusiness } from "@/db/primary-business";
import { formatMoney } from "@/domain/operations/format";
import { QuoteRequestForm } from "../quote-request-form";

async function getProduct(slug:string){const business=await getPrimaryBusiness();if(!business)return null;return getPrisma().product.findFirst({where:{businessId:business.id,slug,isPublished:true,isActive:true},include:{images:{orderBy:{position:"asc"}}}});}
export async function generateMetadata({params}:{params:Promise<{slug:string}>}):Promise<Metadata>{const {slug}=await params;const product=await getProduct(slug);return product?{title:`${product.name} | Nexus 3D`,description:product.publicDescription?.slice(0,160)}:{title:"Producto no encontrado | Nexus 3D"};}

export default async function PublicProductPage({params}:{params:Promise<{slug:string}>}){const {slug}=await params;const [business,product]=await Promise.all([getPrimaryBusiness(),getProduct(slug)]);if(!business||!product)notFound();return <main className="min-h-screen bg-canvas"><header className="border-b border-line bg-surface"><div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-5 py-5 md:px-8"><Link href="/productos" className="text-xl font-extrabold text-brand-950">Nexus 3D</Link><Link href="/productos" className="text-sm font-semibold text-brand-700">← Todos los productos</Link><ThemeSelect /></div></header>
  <div className="mx-auto grid max-w-7xl gap-10 px-5 py-10 md:px-8 lg:grid-cols-[1.1fr_0.9fr] lg:py-14"><section><div className="grid gap-4 sm:grid-cols-2">{product.images.length?product.images.map((image,index)=><div key={image.id} className={`relative overflow-hidden rounded-2xl bg-brand-50 ${index===0?"aspect-[4/3] sm:col-span-2":"aspect-square"}`}><Image src={image.publicUrl} alt={image.altText??product.name} fill priority={index===0} sizes="(max-width: 1024px) 100vw, 55vw" className="object-cover"/></div>):<div className="grid aspect-[4/3] place-items-center rounded-2xl bg-brand-50 text-xl font-bold text-brand-700 sm:col-span-2">Nexus 3D</div>}</div></section>
    <section><p className="section-kicker">{product.category}</p><h1 className="mt-3 text-4xl font-semibold tracking-[-0.04em]">{product.name}</h1><p className="mt-5 whitespace-pre-line text-base leading-7 text-muted">{product.publicDescription}</p><div className="my-7 rounded-2xl bg-surface p-5"><p className="text-sm text-muted">Precio de referencia</p><p className="mt-2 text-3xl font-bold text-brand-800">Desde {formatMoney(product.suggestedPrice.toString(),business.currencyCode)}</p><p className="mt-2 text-xs leading-5 text-muted">El precio final puede cambiar según cantidad, material, acabado y personalización.</p></div><div className="surface-card p-6"><QuoteRequestForm productId={product.id} productName={product.name}/></div></section></div>
  </main>;}
