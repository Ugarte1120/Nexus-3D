import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { getPrisma } from "@/db/client";
import { requirePrimaryBusiness } from "@/db/primary-business";
import { formatMoney } from "@/domain/operations/format";
import { requireAuthenticatedUser } from "@/lib/auth/require-authenticated-user";
import { DeleteProductButton } from "./_components/delete-product-button";
import { toggleProductPublication } from "./actions";
import { RecordBrowser } from "../_components/record-browser";

export const metadata: Metadata = { title: "Catálogo" };

export default async function CatalogPage() {
  await requireAuthenticatedUser();
  const business = await requirePrimaryBusiness();
  const products = await getPrisma().product.findMany({
    where: { businessId: business.id, isActive: true },
    include: {
      images: { orderBy: { position: "asc" }, take: 1 },
      materials: { include: { material: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-5 py-8 md:px-8 lg:px-10 lg:py-10">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="section-kicker">Productos y precios</p>
          <h2 className="mt-2 text-3xl font-semibold">Catálogo</h2>
          <p className="mt-2 max-w-2xl text-sm text-muted">Administra la información comercial, los planos de fabricación y el precio público de cada producto.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/productos" target="_blank" className="rounded-xl border border-line bg-surface px-4 py-2.5 text-sm font-semibold text-brand-800">Ver catálogo público</Link>
          <Link href="/catalogo/nuevo" className="rounded-xl bg-brand-950 px-4 py-2.5 text-sm font-bold text-white">Nuevo producto</Link>
        </div>
      </header>

      {products.length ? (
        <RecordBrowser cards statuses={{ published: "Publicados", draft: "Borradores" }} searchPlaceholder="Buscar producto o categoría…" emptyMessage="No hay productos." records={products.map((product) => ({ id: product.id, status: product.isPublished ? "published" : "draft", search: `${product.name} ${product.category}`, content: (
            <article key={product.id} className="surface-card flex h-full min-w-0 flex-col overflow-hidden">
              <div className="relative aspect-video shrink-0 bg-brand-50">
                {product.images[0] ? (
                  <Image src={product.images[0].publicUrl} alt={product.images[0].altText ?? product.name} fill sizes="(max-width: 768px) 100vw, 33vw" className="object-cover" />
                ) : (
                  <div className="grid h-full place-items-center text-sm font-semibold text-brand-700">Sin fotografía</div>
                )}
                <span className={`absolute left-3 top-3 rounded-full px-3 py-1 text-xs font-bold ${product.isPublished ? "bg-emerald-100 text-emerald-800" : "bg-surface text-muted"}`}>{product.isPublished ? "Publicado" : "Borrador"}</span>
                <div className="absolute right-3 top-3">
                  <DeleteProductButton productId={product.id} productName={product.name} />
                </div>
              </div>
              <div className="flex flex-1 flex-col p-4">
                <p title={product.category} className="section-kicker min-h-4 truncate">{product.category}</p>
                <h3 title={product.name} className="mt-1 line-clamp-2 h-10 break-words text-base font-semibold leading-5">{product.name}</h3>
                <p className="mt-1 line-clamp-2 h-10 break-words text-sm leading-5 text-muted">{product.publicDescription || "Agrega una descripción pública para poder publicarlo."}</p>
                <div className="mt-auto pt-3">
                  <p className="break-words text-lg font-bold text-brand-800">Desde {formatMoney((product.manualPrice ?? product.suggestedPrice).toString(), business.currencyCode)}{product.manualPrice !== null && <span className="ml-2 text-xs font-normal text-muted">Manual</span>}</p>
                  <p className="mt-1 text-xs leading-5 text-muted">{product.materials.length} material(es) · {product.machineMinutes} min de impresión</p>
                  <div className="mt-3 grid grid-cols-3 gap-2">
                    <Link href={`/catalogo/${product.id}/editar`} className="flex min-h-10 items-center justify-center rounded-lg border border-line px-2 py-2 text-center text-xs font-semibold text-brand-800">Editar</Link>
                    {product.isPublished ? <Link href={`/productos/${product.slug}`} target="_blank" aria-label={`Ver publicación de ${product.name}`} className="flex min-h-10 items-center justify-center rounded-lg border border-line px-2 py-2 text-center text-xs font-semibold text-brand-800">Ver</Link> : null}
                    <form action={toggleProductPublication} className={`flex ${product.isPublished ? "" : "col-span-2"}`}><input type="hidden" name="productId" value={product.id} /><button aria-label={`${product.isPublished ? "Bajar publicación de" : "Publicar"} ${product.name}`} className="min-h-10 w-full rounded-lg border border-line px-2 py-2 text-xs font-semibold text-muted">{product.isPublished ? "Ocultar" : "Publicar"}</button></form>
                  </div>
                </div>
              </div>
            </article>
          ) }))} />
      ) : (
        <section className="surface-card p-12 text-center"><h3 className="text-lg font-semibold">Aún no hay productos</h3><p className="mt-2 text-sm text-muted">Crea el primero para comenzar a construir tu catálogo público.</p><Link href="/catalogo/nuevo" className="mt-5 inline-flex rounded-xl bg-brand-950 px-4 py-2.5 text-sm font-bold text-white">Crear producto</Link></section>
      )}
    </div>
  );
}
