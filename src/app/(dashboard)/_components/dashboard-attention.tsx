import Link from "next/link";
import { ArrowRight, Boxes, ClipboardList, FileText, PauseCircle } from "lucide-react";
import type { getDashboardAttention } from "@/db/dashboard-attention";
import { shortId } from "@/domain/operations/format";

type Props = Awaited<ReturnType<typeof getDashboardAttention>> & { lowStock: number };

export function DashboardAttention({ requests, deliveries, pausedJobs, lowStock }: Props) {
  const groups = [
    { title: "Solicitudes nuevas", icon: FileText, href: "/cotizaciones", action: "Abrir cotizaciones", empty: "No hay solicitudes nuevas por atender.", items: requests.map(item => ({ id: item.id, href: `/cotizaciones/solicitudes/${item.id}`, title: item.name, detail: `SOL-${shortId(item.id)} · Preparar cotización` })) },
    { title: "Entregas pendientes", icon: ClipboardList, href: "/pedidos", action: "Abrir pedidos", empty: "No hay entregas pendientes con fecha asignada.", items: deliveries.map(item => ({ id: item.id, href: `/pedidos/${item.id}`, title: item.customer?.name || "Sin cliente", detail: `PED-${shortId(item.id)} · Entrega: ${item.dueDate ? new Intl.DateTimeFormat("es", { dateStyle: "medium", timeZone: "UTC" }).format(item.dueDate) : "Sin fecha"}` })) },
    { title: "Trabajos pausados", icon: PauseCircle, href: "/produccion", action: "Abrir producción", empty: "No hay trabajos pausados por revisar.", items: pausedJobs.map(item => ({ id: item.id, href: `/produccion/${item.id}`, title: item.orderItem.description, detail: `JOB-${shortId(item.id)} · Revisar antes de reanudar` })) },
  ];
  return <section aria-labelledby="attention-title" className="space-y-4">
    <header><p className="section-kicker">Siguiente paso</p><h1 id="attention-title" className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">Requiere tu atención</h1><p className="mt-2 text-sm text-muted">Abre un registro para continuar. Hasta tres por sección: solicitudes más antiguas, entregas por fecha y trabajos pausados.</p></header>
    {lowStock > 0 && <Link href="/inventario?stock=bajo" className="flex min-h-14 items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-900"><Boxes aria-hidden="true" className="size-5 shrink-0" /><span className="flex-1 text-sm"><strong>{lowStock} {lowStock === 1 ? "material por reponer" : "materiales por reponer"}</strong><span className="mt-1 block">Revisa las existencias y registra una compra cuando recibas el material.</span></span><ArrowRight aria-hidden="true" className="size-5 shrink-0" /></Link>}
    <div className="grid gap-4 xl:grid-cols-3">{groups.map(({ title, icon: Icon, href, action, empty, items }) => <article key={title} className="surface-card flex min-w-0 flex-col p-4 sm:p-5">
      <h2 className="flex items-center gap-2 font-semibold"><Icon aria-hidden="true" className="size-5 shrink-0 text-brand-700" />{title}</h2>
      {items.length ? <ul className="mt-3 divide-y divide-line">{items.map(item => <li key={item.id}><Link href={item.href} className="flex min-h-16 items-center gap-2 rounded-lg py-3 hover:bg-brand-50"><span className="min-w-0 flex-1"><span className="block break-words text-sm font-semibold text-brand-800">{item.title}</span><span className="mt-1 block text-xs leading-5 text-muted">{item.detail}</span></span><ArrowRight aria-hidden="true" className="size-4 shrink-0 text-brand-700" /></Link></li>)}</ul> : <p className="mt-4 text-sm leading-6 text-muted">{empty}</p>}
      <Link href={href} className="mt-auto inline-flex min-h-11 items-center gap-2 pt-3 text-sm font-semibold text-brand-700">{action}<ArrowRight aria-hidden="true" className="size-4" /></Link>
    </article>)}</div>
  </section>;
}
