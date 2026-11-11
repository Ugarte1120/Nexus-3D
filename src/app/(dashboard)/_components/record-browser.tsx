"use client";

import { Search } from "lucide-react";
import { useId, useState, type ReactNode } from "react";

type RecordItem = { id: string; status: string; search: string; content: ReactNode };

export function RecordBrowser({ records, statuses, emptyMessage, cards = false, searchPlaceholder = "Buscar por cliente, producto o número…" }: { records: RecordItem[]; statuses: Record<string, string>; emptyMessage: string; cards?: boolean; searchPlaceholder?: string }) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const id = useId();
  const visible = records.filter(record => (!status || record.status === status) && record.search.toLocaleLowerCase("es").includes(query.toLocaleLowerCase("es").trim()));
  return <section className="space-y-4">
    <div className="flex flex-col gap-3 sm:flex-row">
      <div className="relative flex-1"><Search aria-hidden="true" className="absolute top-3.5 left-3 size-5 text-muted" /><label htmlFor={`${id}-search`} className="sr-only">Buscar registros</label><input id={`${id}-search`} type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder={searchPlaceholder} className="h-12 w-full rounded-xl border border-line bg-surface pr-3 pl-10 text-base" /></div>
      <label className="sm:max-w-52"><span className="sr-only">Filtrar por estado</span><select value={status} onChange={event => setStatus(event.target.value)} className="h-12 w-full rounded-xl border border-line bg-surface px-3 text-base"><option value="">Todos los estados</option>{Object.entries(statuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
    </div>
    <p role="status" className="text-xs text-muted">{visible.length} de {records.length} registros</p>
    <div className={`grid gap-4 ${cards ? "auto-rows-fr md:grid-cols-2 xl:grid-cols-3" : ""}`}>{visible.length ? visible.map(record => <div key={record.id} className={cards ? "min-w-0" : undefined}>{record.content}</div>) : <p className="surface-card col-span-full px-5 py-12 text-center text-sm text-muted">{records.length ? "No hay coincidencias. Prueba otro filtro o búsqueda." : emptyMessage}</p>}</div>
  </section>;
}
