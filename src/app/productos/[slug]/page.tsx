import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Check, Layers, Palette } from "lucide-react";
import { getPrisma } from "@/db/client";
import { getPrimaryBusiness } from "@/db/primary-business";
import { formatMoney } from "@/domain/operations/format";
import { CatalogHeader } from "../_components/catalog-header";
import { CatalogBackLink } from "../_components/catalog-back-link";
import { ProductGallery } from "../_components/product-gallery";
import { ProductInquiry } from "../_components/product-inquiry";
import { AddToQuoteList } from "../_components/quote-list-controls";

async function getProduct(slug: string) {
  const business = await getPrimaryBusiness();
  if (!business) return null;
  return getPrisma().product.findFirst({ where: { businessId: business.id, slug, isPublished: true, isActive: true }, include: { images: { orderBy: { position: "asc" } } } });
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProduct(slug);
  return product ? { title: product.name, description: product.publicDescription?.slice(0, 160) } : { title: "Producto no encontrado" };
}

export default async function PublicProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [business, product] = await Promise.all([getPrimaryBusiness(), getProduct(slug)]);
  if (!business || !product) notFound();
  const price = formatMoney(product.suggestedPrice.toString(), business.currencyCode);

  return <main className="min-h-screen bg-canvas pb-[calc(6rem+env(safe-area-inset-bottom))] lg:pb-12">
    <CatalogHeader />
    <div className="mx-auto grid max-w-7xl items-start gap-6 px-4 py-5 sm:gap-10 sm:px-8 sm:py-8 lg:grid-cols-[1.15fr_1fr]">
      <ProductGallery name={product.name} images={product.images.map(image => ({ id: image.id, url: image.publicUrl, alt: image.altText ?? product.name }))} />
      <section className="min-w-0 lg:sticky lg:top-26">
        <p className="section-kicker">{product.category}</p>
        <div className="mt-2 flex items-center gap-2"><CatalogBackLink /><h1 className="min-w-0 text-3xl font-semibold tracking-tight sm:text-4xl">{product.name}</h1></div>
        <div className="my-5"><p className="text-xs text-muted">Precio de referencia por unidad</p><p className="mt-1 text-3xl font-bold text-brand-800"><span className="text-base font-normal text-muted">Desde </span>{price}</p></div>
        <p className="whitespace-pre-line text-sm leading-7 text-muted sm:text-base">{product.publicDescription || "Una pieza fabricada en 3D. Cuéntanos qué necesitas y revisaremos las opciones contigo."}</p>
        <div className="my-6 flex flex-wrap gap-2 text-xs font-medium text-brand-800"><span className="flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-2"><Layers aria-hidden="true" className="size-4" />Fabricación 3D</span><span className="flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-2"><Palette aria-hidden="true" className="size-4" />Consulta personalización</span></div>
        <ProductInquiry productId={product.id} productName={product.name} price={price} />
        <AddToQuoteList product={{ id: product.id, name: product.name, slug: product.slug!, image: product.images[0] ? { url: product.images[0].publicUrl, alt: product.images[0].altText ?? product.name } : null }} />
        <div className="mt-7 border-t border-line pt-5"><h2 className="text-sm font-semibold">¿Cómo funciona?</h2><ol className="mt-3 space-y-3 text-sm text-muted">{["Cuéntanos la cantidad y cómo imaginas tu pieza.", "Revisamos material, acabado y disponibilidad.", "Te contactamos para confirmar precio y detalles."].map(text => <li key={text} className="flex gap-2"><Check aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-brand-700" />{text}</li>)}</ol><p className="mt-4 text-xs leading-5 text-muted">El precio final puede variar según cantidad, material y personalización. Esta solicitud no confirma un pedido.</p></div>
      </section>
    </div>
  </main>;
}
