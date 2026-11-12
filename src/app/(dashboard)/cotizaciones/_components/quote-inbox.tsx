"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowUpRight, FileText, Inbox, Search } from "lucide-react";
import { formatMoney, shortId } from "@/domain/operations/format";
import { quoteInput } from "./action-form";
import { inboxStatusLabels, isClosedQuote, restoreInboxFilter, type InboxTab } from "./quote-inbox-state";

type Row = { id: string; name: string; contact: string; product: string; quantity: number; date: string; imageUrl: string | null; status: string; total?: number; issued?: boolean; orderId?: string | null; versionNumber?: number };

export function QuoteInbox({ requests, quotes, currency }: { requests: Row[]; quotes: Row[]; currency: string }) {
  const activeQuotes = quotes.filter(row => !isClosedQuote(row.status));
  const closedQuotes = quotes.filter(row => isClosedQuote(row.status));
  const [tab, setTab] = useState<InboxTab>(requests.some(row => row.status === "NEW" || row.status === "CONTACTED") || !quotes.length ? "requests" : activeQuotes.length ? "quotes" : "closed");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [limit, setLimit] = useState(12);
  useEffect(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem("quote-inbox") ?? "null");
      if (!saved) return;
      const restored = restoreInboxFilter(saved.tab, saved.status);
      if (!restored) return;
      queueMicrotask(() => {
        setTab(restored.tab);
        setQuery(typeof saved.query === "string" ? saved.query : "");
        setStatus(restored.status);
        setLimit(Number.isSafeInteger(saved.limit) && saved.limit >= 12 ? saved.limit : 12);
      });
    } catch { /* Storage may be unavailable in private browsing. */ }
  }, []);
  function filter(nextTab: InboxTab, nextQuery: string, nextStatus: string, nextLimit = 12) {
    setTab(nextTab); setQuery(nextQuery); setStatus(nextStatus); setLimit(nextLimit);
    try { sessionStorage.setItem("quote-inbox", JSON.stringify({ tab: nextTab, query: nextQuery, status: nextStatus, limit: nextLimit })); } catch { /* Filtering still works without storage. */ }
  }
  const source = tab === "requests" ? requests : tab === "closed" ? closedQuotes : activeQuotes;
  const labels = inboxStatusLabels[tab];
  const term = query.trim().toLocaleLowerCase("es");
  const rows = source.filter(row => (!status || row.status === status) && `${row.name} ${row.contact} ${row.product} ${shortId(row.id)}`.toLocaleLowerCase("es").includes(term));
  const pending = requests.filter(row => row.status === "NEW" || row.status === "CONTACTED").length;
  return <section className="space-y-5">
    <div className="grid grid-cols-3 gap-1 rounded-2xl border border-line bg-surface p-1.5 sm:gap-2" role="group" aria-label="Bandeja comercial">{([
      ["requests", `Solicitudes · ${pending}`], ["quotes", `Cotizaciones · ${activeQuotes.length}`], ["closed", `Cerradas · ${closedQuotes.length}`],
    ] as const).map(([value, label]) => <button key={value} type="button" aria-pressed={tab === value} aria-controls="quote-results" id={`tab-${value}`} onClick={() => filter(value, query, "")} className={`min-h-12 min-w-0 break-words rounded-xl px-1 text-xs font-semibold sm:px-2 sm:text-sm ${tab === value ? "bg-brand-950 text-white" : "text-muted"}`}>{label}</button>)}</div>
    <div className="grid grid-cols-[minmax(0,1fr)_8.5rem] gap-2 sm:grid-cols-[minmax(0,1fr)_220px]"><label className="relative block"><span className="sr-only">Buscar por cliente, producto, contacto o folio</span><Search size={18} className="pointer-events-none absolute left-3 top-4 text-muted" /><input type="search" value={query} onChange={e => filter(tab, e.target.value, status)} placeholder="Buscar…" className={`${quoteInput} pl-10`} /></label><label><span className="sr-only">Filtrar por estado</span><select value={status} onChange={e => filter(tab, query, e.target.value)} className={quoteInput}><option value="">Todos</option>{Object.entries(labels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label></div>
    <div role="region" id="quote-results" aria-labelledby={`tab-${tab}`}>
      <div className="mb-3 flex items-center justify-between gap-2"><p className="text-xs text-muted" role="status">{Math.min(limit, rows.length)} de {rows.length} resultados</p>{(query || status) && <button type="button" onClick={() => filter(tab, "", "")} className="min-h-11 text-xs font-semibold text-brand-700">Limpiar filtros</button>}</div>
      {rows.length ? <div className="grid gap-3 lg:grid-cols-2">{rows.slice(0, limit).map(row => <Link key={row.id} href={tab === "requests" ? `/cotizaciones/solicitudes/${row.id}` : `/cotizaciones/${row.id}`} className="surface-card group min-w-0 p-4 transition hover:border-brand-300 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-500">
        <div className="flex flex-wrap items-start justify-between gap-2"><div className="min-w-0 flex-1"><p className="text-[11px] font-bold text-brand-700">{tab === "requests" ? "SOL" : "COT"}-{shortId(row.id)} <span className="font-normal text-muted">· {row.date}</span></p><h3 className="mt-1 line-clamp-2 break-words font-semibold">{row.name}</h3></div><span className={`max-w-full rounded-full px-2.5 py-1 text-xs font-semibold ${row.status === "NEW" || row.status === "DRAFT" ? "bg-accent-100 text-accent-700" : row.status === "ACCEPTED" ? "bg-emerald-100 text-emerald-800" : "bg-brand-100 text-brand-800"}`}>{row.status === "DRAFT" && row.issued ? "PDF listo" : (labels as Record<string, string>)[row.status]}</span></div>
        <div className="mt-3 flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {row.imageUrl ? <img src={row.imageUrl} alt="" className="size-11 shrink-0 rounded-xl bg-white object-contain" /> : <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-canvas text-muted"><FileText size={20} /></div>}
          <div className="min-w-0"><p className="line-clamp-1 break-words text-sm">{row.product}</p><p className="mt-1 text-xs text-muted">{row.quantity} unidades{row.versionNumber ? ` · Versión ${row.versionNumber}` : ""}{row.orderId ? " · Pedido creado" : ""}</p></div>
        </div><div className="mt-3 flex items-center justify-between gap-2 border-t border-line pt-3"><p className="font-bold">{row.total !== undefined ? formatMoney(row.total, currency) : "Por cotizar"}</p><span className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700">Ver detalle<ArrowUpRight size={16} /></span></div>
      </Link>)}</div> : <div className="surface-card px-6 py-14 text-center"><Inbox className="mx-auto text-muted" size={30} /><h3 className="mt-4 font-semibold">{query || status ? "No hay coincidencias" : tab === "requests" ? "Aún no hay solicitudes" : tab === "closed" ? "Aún no hay cotizaciones cerradas" : "Aún no hay cotizaciones activas"}</h3><p className="mt-2 text-sm text-muted">{query || status ? "Prueba con otra búsqueda o cambia los filtros." : tab === "closed" ? "Las cotizaciones aceptadas, rechazadas y vencidas aparecerán aquí." : "Las nuevas oportunidades aparecerán aquí."}</p></div>}
    </div>
    {rows.length > limit && <button type="button" onClick={() => filter(tab, query, status, limit + 12)} className="min-h-12 w-full rounded-xl border border-line bg-surface text-sm font-semibold">Mostrar más · {rows.length - limit} restantes</button>}
  </section>;
}
