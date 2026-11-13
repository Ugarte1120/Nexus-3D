"use client";

import { useId, type ReactNode } from "react";
import { Inbox, Search } from "lucide-react";
import type { OperationsTab } from "@/domain/operations/inbox-state";
import { useOperationsInbox } from "./use-operations-inbox";

type Row = { id: string; status: string; search: string; content: ReactNode };

export function filterOperations(rows: Row[], closedStatuses: string[], tab: OperationsTab, query: string, status: string) {
  const term = query.trim().toLocaleLowerCase("es");
  return rows.filter(row => (tab === "all" || closedStatuses.includes(row.status) === (tab === "closed")) && (!status || row.status === status) && row.search.toLocaleLowerCase("es").includes(term));
}

export function OperationsInbox({ rows, labels, closedStatuses, emptyMessage, storageKey }: { rows: Row[]; labels: Record<string, string>; closedStatuses: string[]; emptyMessage: string; storageKey: string }) {
  const id = useId();
  const activeCount = rows.filter(row => !closedStatuses.includes(row.status)).length;
  const { tab, query, status, limit, ready, filter, remember } = useOperationsInbox(storageKey, activeCount || !rows.length ? "active" : "closed", labels, closedStatuses);
  const visible = filterOperations(rows, closedStatuses, tab, query, status);
  const input = "min-h-12 w-full rounded-xl border border-line bg-surface px-3 py-2 text-base";
  return <section className="space-y-5" aria-busy={!ready} onClickCapture={event => {
    const link = (event.target as HTMLElement).closest<HTMLAnchorElement>("a[href]");
    if (link && event.button === 0 && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey && link.target !== "_blank" && !link.hasAttribute("download")) remember();
  }}>
    <div role="group" aria-label="Seguimiento de operaciones" className="grid grid-cols-3 gap-1 rounded-2xl border border-line bg-surface p-1.5 sm:gap-2">
      {([["active", "En curso", activeCount], ["closed", "Finalizados", rows.length - activeCount], ["all", "Todos", rows.length]] as const).map(([value, label, count]) => <button key={value} type="button" disabled={!ready} aria-pressed={tab === value} aria-controls={`${id}-results`} onClick={() => filter(value, query, "")} className={`min-h-12 min-w-0 rounded-xl px-1 text-xs font-semibold sm:px-2 sm:text-sm ${tab === value ? "bg-brand-950 text-white" : "text-muted"}`}>{label} · {count}</button>)}
    </div>
    <div className="grid grid-cols-[minmax(0,1fr)_8.5rem] gap-2 sm:grid-cols-[minmax(0,1fr)_220px]">
      <label className="relative block"><span className="sr-only">Buscar por cliente, producto o folio</span><Search aria-hidden="true" size={18} className="pointer-events-none absolute left-3 top-4 text-muted" /><input type="search" placeholder="Buscar…" disabled={!ready} value={query} onChange={event => filter(tab, event.target.value, status)} className={`${input} pl-10`} /></label>
      <label><span className="sr-only">Filtrar por estado</span><select disabled={!ready} value={status} onChange={event => filter(tab, query, event.target.value)} className={input}><option value="">Todos los estados</option>{Object.entries(labels).filter(([value]) => tab === "all" || closedStatuses.includes(value) === (tab === "closed")).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
    </div>
    <div id={`${id}-results`} role="region" aria-label="Resultados">
      <div className="mb-3 flex items-center justify-between gap-2"><p role="status" className="text-xs text-muted">{Math.min(limit, visible.length)} de {visible.length} resultados</p>{(query || status) && <button type="button" onClick={() => filter(tab, "", "")} className="min-h-11 text-xs font-semibold text-brand-700">Limpiar filtros</button>}</div>
      {visible.length ? <div className="grid items-start gap-3 lg:grid-cols-2 lg:items-stretch">{visible.slice(0, limit).map(row => <div key={row.id} className="min-w-0 lg:h-full">{row.content}</div>)}</div> : <div className="surface-card px-6 py-14 text-center"><Inbox aria-hidden="true" size={30} className="mx-auto text-muted" /><h3 className="mt-4 font-semibold">{query || status ? "No hay coincidencias" : "No hay registros"}</h3><p className="mt-2 text-sm text-muted">{query || status ? "Prueba con otra búsqueda o cambia los filtros." : rows.length ? "Los registros de esta sección aparecerán aquí." : emptyMessage}</p></div>}
    </div>
    {visible.length > limit && <button type="button" disabled={!ready} onClick={() => filter(tab, query, status, limit + 12)} className="min-h-12 w-full rounded-xl border border-line bg-surface text-sm font-semibold">Mostrar más · {visible.length - limit} restantes</button>}
  </section>;
}
