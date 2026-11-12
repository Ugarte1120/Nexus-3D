"use client";

import Link from "next/link";
import { useState } from "react";
import { ClipboardList, Trash2 } from "lucide-react";
import { QuoteRequestForm } from "../quote-request-form";
import { MAX_REQUEST_QUANTITY } from "@/domain/quotes/request-items";
import { clearSubmittedItems, removeListItem, updateListItem, useQuoteList, type ListItem } from "./quote-list-store";

const field = "mt-2 min-h-12 w-full rounded-xl border border-line bg-surface px-3 py-2 text-base";

function ListItemEditor({ item }: { item: ListItem }) {
  const [quantity, setQuantity] = useState<string | null>(null);
  return <article className="rounded-2xl border border-line bg-surface p-4 sm:p-6">
    <div className="flex items-start justify-between gap-3"><Link href={`/productos/${encodeURIComponent(item.slug)}`} className="break-words font-semibold text-brand-800">{item.name}</Link><button type="button" onClick={() => removeListItem(item.id)} aria-label={`Eliminar ${item.name} de la lista`} className="grid min-h-11 min-w-11 shrink-0 place-items-center rounded-xl text-muted hover:bg-red-50 hover:text-red-700"><Trash2 aria-hidden="true" className="size-5" /></button></div>
    <label className="mt-2 block max-w-40 text-sm font-semibold">Cantidad<input type="number" inputMode="numeric" min="1" max={MAX_REQUEST_QUANTITY} step="1" required value={quantity ?? item.quantity} onChange={event => {
      const value = event.target.value;
      setQuantity(value);
      if (event.target.validity.valid) updateListItem(item.id, { quantity: Number(value) });
    }} onBlur={event => { if (event.target.validity.valid) setQuantity(null); }} className={field} /></label>
    <label className="mt-4 block text-sm font-semibold">Personalización de este producto (opcional)<textarea maxLength={2000} rows={3} value={item.message} onChange={event => updateListItem(item.id, { message: event.target.value })} className={field} /></label>
  </article>;
}

export function QuoteList() {
  const items = useQuoteList();
  const [sent, setSent] = useState(false);
  if (sent) return <section role="status" className="mt-6 rounded-2xl border border-line bg-surface p-6"><h2 className="text-xl font-semibold">Solicitud enviada</h2><p className="mt-2 text-sm leading-6 text-muted">Recibimos tu lista. Te contactaremos para confirmar detalles y precio final.</p><Link href="/productos" className="mt-4 inline-flex min-h-11 items-center font-semibold text-brand-800">Volver al catálogo</Link></section>;
  if (!items.length) return <section className="mt-6 rounded-2xl border border-dashed border-line bg-surface p-8 text-center"><ClipboardList aria-hidden="true" className="mx-auto size-8 text-brand-700" /><h2 className="mt-4 text-xl font-semibold">Tu lista está vacía</h2><p className="mt-2 text-sm text-muted">Explora el catálogo y agrega los productos que quieras cotizar.</p><Link href="/productos" className="mt-5 inline-flex min-h-12 items-center rounded-full bg-brand-950 px-5 text-sm font-bold text-white">Explorar productos</Link></section>;
  return <div className="mt-6 space-y-5"><div className="flex flex-wrap items-center justify-between gap-3"><p className="text-sm text-muted">{items.length} {items.length === 1 ? "producto" : "productos"} · La selección se guarda en este navegador.</p><Link href="/productos" className="inline-flex min-h-11 items-center text-sm font-semibold text-brand-800">Seguir explorando</Link></div>
    <QuoteRequestForm items={items.map(item => ({ productId: item.id, quantity: item.quantity, message: item.message || null }))} onSuccess={() => { clearSubmittedItems(items); setSent(true); }}>
      <div className="space-y-4">{items.map(item => <ListItemEditor key={item.id} item={item} />)}</div>
    </QuoteRequestForm>
  </div>;
}
