"use client";

import Link from "next/link";
import Image from "next/image";
import { useState } from "react";
import { ClipboardList, PackageSearch, Trash2 } from "lucide-react";
import { QuoteRequestForm } from "../quote-request-form";
import { MAX_REQUEST_QUANTITY } from "@/domain/quotes/request-items";
import { clearSubmittedItems, removeListItem, updateListItem, useQuoteList, type ListItem } from "./quote-list-store";
import { RequestConfirmation } from "./request-confirmation";

const field = "mt-2 min-h-12 w-full rounded-xl border border-line bg-surface px-3 py-2 text-base";

export function ListItemEditor({ item }: { item: ListItem }) {
  const [quantity, setQuantity] = useState<string | null>(null);
  const href = `/productos/${encodeURIComponent(item.slug)}`;
  return <article aria-label={item.name} className="grid grid-cols-[4rem_minmax(0,1fr)_auto] items-start gap-x-3 gap-y-2 p-3 sm:grid-cols-[5rem_minmax(0,1fr)_6rem_auto] sm:gap-x-4 sm:p-4">
    <Link href={href} aria-label={`Ver ${item.name}`} className="relative row-span-2 block size-16 overflow-hidden rounded-xl bg-brand-50 sm:size-20">
      {item.image ? <Image src={item.image.url} alt={item.image.alt} fill sizes="(min-width: 640px) 80px, 64px" className="object-contain p-1" /> : <span role="img" aria-label="Imagen próximamente" className="flex h-full items-center justify-center text-brand-700"><PackageSearch aria-hidden="true" className="size-7" /></span>}
    </Link>
    <Link href={href} className="min-w-0 self-center break-words text-sm font-semibold text-brand-800 sm:text-base">{item.name}</Link>
    <label className="col-start-2 row-start-2 flex items-center gap-2 text-xs font-semibold sm:col-start-3 sm:row-start-1 sm:flex-col sm:items-start sm:gap-1">Cantidad<span className="sr-only"> de {item.name}</span><input type="number" inputMode="numeric" min="1" max={MAX_REQUEST_QUANTITY} step="1" required value={quantity ?? item.quantity} onChange={event => {
      const value = event.target.value;
      setQuantity(value);
      if (event.target.validity.valid) updateListItem(item.id, { quantity: Number(value) });
    }} onBlur={event => { if (event.target.validity.valid) setQuantity(null); }} className="min-h-11 w-20 rounded-lg border border-line bg-surface px-2 text-base sm:w-full" /></label>
    <button type="button" onClick={() => removeListItem(item.id)} aria-label={`Eliminar ${item.name} de la lista`} className="col-start-3 row-start-1 grid size-11 shrink-0 place-items-center rounded-xl text-muted hover:bg-danger-soft hover:text-danger-text sm:col-start-4"><Trash2 aria-hidden="true" className="size-4" /></button>
    <details className="col-span-2 col-start-2 min-w-0 sm:col-span-3"><summary className="min-h-11 cursor-pointer py-3 text-xs font-semibold text-brand-800">Personalización{item.message ? " · Con indicaciones" : " (opcional)"}</summary><label className="block text-sm font-semibold">Indicaciones para {item.name}<textarea maxLength={2000} rows={2} value={item.message} onChange={event => updateListItem(item.id, { message: event.target.value })} className={field} /></label></details>
  </article>;
}

export function QuoteList() {
  const items = useQuoteList();
  const [sent, setSent] = useState<{ requestId?: string; phone: string; message: string; items: ListItem[] } | null>(null);
  if (sent) return <div className="mt-6"><RequestConfirmation {...sent}><Link href="/productos" className="mt-4 inline-flex min-h-11 items-center font-semibold text-brand-800">Explorar productos</Link></RequestConfirmation></div>;
  if (!items.length) return <section className="mt-6 rounded-2xl border border-dashed border-line bg-surface p-8 text-center"><ClipboardList aria-hidden="true" className="mx-auto size-8 text-brand-700" /><h2 className="mt-4 text-xl font-semibold">Tu lista está vacía</h2><p className="mt-2 text-sm text-muted">Explora el catálogo y agrega los productos que quieras cotizar.</p><Link href="/productos" className="mt-5 inline-flex min-h-12 items-center rounded-full bg-brand-950 px-5 text-sm font-bold text-white">Explorar productos</Link></section>;
  return <div className="mt-6 space-y-5"><div className="flex flex-wrap items-center justify-between gap-3"><p className="text-sm text-muted">{items.length} {items.length === 1 ? "producto" : "productos"}</p><Link href="/productos" className="inline-flex min-h-11 items-center text-sm font-semibold text-brand-800">Seguir explorando</Link></div>
    <QuoteRequestForm items={items.map(item => ({ productId: item.id, quantity: item.quantity, message: item.message || null }))} onSuccess={(result, phone, message) => { setSent({ requestId: result.requestId, phone, message, items: items.map(item => ({ ...item })) }); clearSubmittedItems(items); }}>
      <div className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">{items.map(item => <ListItemEditor key={item.id} item={item} />)}</div>
    </QuoteRequestForm>
  </div>;
}
