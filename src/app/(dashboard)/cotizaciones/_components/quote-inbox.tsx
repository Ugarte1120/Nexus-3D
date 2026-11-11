"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowUpRight, FileText, Inbox, Search } from "lucide-react";
import { formatMoney, shortId } from "@/domain/operations/format";
import { quoteLabels, requestLabels } from "@/domain/quotes/workflow";
import { quoteInput } from "./action-form";

type Row = { id: string; name: string; contact: string; product: string; quantity: number; date: string; imageUrl: string | null; status: string; total?: number; issued?: boolean; orderId?: string | null };

export function QuoteInbox({ requests, quotes, currency }: { requests: Row[]; quotes: Row[]; currency: string }) {
  const [tab, setTab] = useState<"requests" | "quotes">(requests.some(row => row.status === "NEW" || row.status === "CONTACTED") || !quotes.length ? "requests" : "quotes");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const source = tab === "requests" ? requests : quotes;
  const labels = tab === "requests" ? requestLabels : quoteLabels;
  const term = query.trim().toLocaleLowerCase("es");
  const rows = source.filter(row => (!status || row.status === status) && `${row.name} ${row.contact} ${row.product} ${shortId(row.id)}`.toLocaleLowerCase("es").includes(term));
  const pending = requests.filter(row => row.status === "NEW" || row.status === "CONTACTED").length;
  return <section className="space-y-5">
    <div className="flex gap-2 rounded-2xl border border-line bg-surface p-1.5" role="group" aria-label="Bandeja comercial">{([
      ["requests", `Solicitudes (${pending} abiertas)`], ["quotes", `Cotizaciones (${quotes.length})`],
    ] as const).map(([value, label]) => <button key={value} type="button" aria-pressed={tab === value} aria-controls="quote-results" id={`tab-${value}`} onClick={() => { setTab(value); setStatus(""); }} className={`min-h-12 flex-1 rounded-xl px-3 text-sm font-semibold ${tab === value ? "bg-brand-950 text-white" : "text-muted"}`}>{label}</button>)}</div>
    <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_220px]"><label className="relative block"><span className="sr-only">Buscar por cliente, producto, contacto o folio</span><Search size={18} className="pointer-events-none absolute left-4 top-4 text-muted" /><input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Cliente, producto o folio…" className={`${quoteInput} pl-11`} /></label><label><span className="sr-only">Filtrar por estado</span><select value={status} onChange={e => setStatus(e.target.value)} className={quoteInput}><option value="">Todos los estados</option>{Object.entries(labels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label></div>
    <div role="region" id="quote-results" aria-labelledby={`tab-${tab}`}>
      <p className="mb-3 text-xs text-muted" role="status">{rows.length} resultados</p>
      {rows.length ? <div className="grid gap-4 lg:grid-cols-2">{rows.map(row => <Link key={row.id} href={tab === "requests" ? `/cotizaciones/solicitudes/${row.id}` : `/cotizaciones/${row.id}`} className="surface-card group min-w-0 p-5 transition hover:border-brand-300 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-500">
        <div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="text-xs font-bold text-brand-700">{tab === "quotes" ? "COT" : "SOL"}-{shortId(row.id)}</p><h3 className="mt-2 break-words text-lg font-semibold">{row.name}</h3></div><span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${row.status === "NEW" || row.status === "DRAFT" ? "bg-accent-100 text-accent-700" : row.status === "ACCEPTED" ? "bg-emerald-100 text-emerald-800" : "bg-brand-100 text-brand-800"}`}>{row.status === "DRAFT" && row.issued ? "PDF listo" : (labels as Record<string, string>)[row.status]}</span></div>
        <div className="mt-4 flex gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {row.imageUrl ? <img src={row.imageUrl} alt="" className="size-16 shrink-0 rounded-xl bg-white object-contain" /> : <div className="grid size-16 shrink-0 place-items-center rounded-xl bg-canvas text-muted"><FileText size={24} /></div>}
          <div className="min-w-0"><p className="line-clamp-2 break-words text-sm font-semibold">{row.product}</p><p className="mt-1 text-xs text-muted">{row.quantity} unidades · {row.date}</p><p className="mt-1 truncate text-xs text-muted">{row.contact}</p></div>
        </div><div className="mt-5 flex items-center justify-between gap-2 border-t border-line pt-4"><p className="font-bold">{row.total !== undefined ? formatMoney(row.total, currency) : "Por cotizar"}</p><span className="inline-flex items-center gap-1 text-sm font-semibold text-brand-700">Abrir detalle<ArrowUpRight size={16} /></span></div>{row.orderId && <p className="mt-2 text-xs text-muted">Pedido creado</p>}
      </Link>)}</div> : <div className="surface-card px-6 py-14 text-center"><Inbox className="mx-auto text-muted" size={30} /><h3 className="mt-4 font-semibold">{query || status ? "No hay coincidencias" : tab === "requests" ? "Aún no hay solicitudes" : "Aún no hay cotizaciones"}</h3><p className="mt-2 text-sm text-muted">{query || status ? "Prueba con otra búsqueda o cambia los filtros." : "Las nuevas oportunidades aparecerán aquí."}</p></div>}
    </div>
  </section>;
}
