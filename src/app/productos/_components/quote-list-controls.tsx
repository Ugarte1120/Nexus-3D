"use client";

import Link from "next/link";
import { ClipboardList, Plus } from "lucide-react";
import { MAX_REQUEST_ITEMS } from "@/domain/quotes/request-items";
import { addToList, useQuoteList, type ListProduct } from "./quote-list-store";

export function QuoteListLink() {
  const items = useQuoteList();
  return <Link href="/productos/lista" aria-label={`Mi lista de cotización (${items.length})`} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-brand-50 px-3 text-xs font-semibold text-brand-800 sm:text-sm"><ClipboardList aria-hidden="true" className="size-4" /><span aria-hidden="true">({items.length})</span></Link>;
}

export function AddToQuoteList({ product }: { product: ListProduct }) {
  const items = useQuoteList();
  const exists = items.some(item => item.id === product.id);
  const full = items.length >= MAX_REQUEST_ITEMS;
  const classes = "mt-3 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-brand-200 px-3 py-2 text-center text-sm font-semibold text-brand-800 hover:bg-brand-50 disabled:opacity-50";
  return exists ? <Link href="/productos/lista" className={classes}><ClipboardList aria-hidden="true" className="size-4 shrink-0" />Ver mi lista</Link> : <button type="button" disabled={full} onClick={() => addToList(product)} aria-label={`Agregar ${product.name} a mi lista de cotización`} className={classes}><Plus aria-hidden="true" className="size-4 shrink-0" />{full ? "Lista completa (30)" : "Agregar a mi lista"}</button>;
}
