import Link from "next/link";
import { ArrowRight, Calculator, ClipboardList, ExternalLink, PackagePlus, Sparkles } from "lucide-react";
import { getPrisma } from "@/db/client";
import { getPrimaryBusiness } from "@/db/primary-business";
import { formatMoney } from "@/domain/operations/format";
import { requireAuthenticatedUser } from "@/lib/auth/require-authenticated-user";
import { getInventoryLevels } from "@/db/inventory-levels";
import { getDashboardAttention } from "@/db/dashboard-attention";
import { DashboardAttention } from "./_components/dashboard-attention";

export default async function Home() {
  await requireAuthenticatedUser();
  const business = await getPrimaryBusiness();
  let attention: Awaited<ReturnType<typeof getDashboardAttention>> = { requests: [], deliveries: [], pausedJobs: [] };
  let lowStock = 0;
  let summary = [
    { label: "Pedidos activos", value: "0", detail: "Sin pedidos pendientes" },
    { label: "Trabajos pendientes", value: "0", detail: "En cola, imprimiendo o pausados" },
    { label: "Materiales por reponer", value: "0", detail: "Materiales activos en su mínimo o por debajo" },
    { label: "Balance de caja acumulado", value: "$0", detail: "Cobros menos gastos de todo el historial" },
  ];

  if (business) {
    const prisma = getPrisma();
    const [orders, jobs, stock, payments, expenses, pending] = await Promise.all([
      prisma.order.count({ where: { businessId: business.id, status: { notIn: ["COMPLETED", "CANCELLED"] } } }),
      prisma.productionJob.count({ where: { orderItem: { order: { businessId: business.id } }, status: { in: ["QUEUED", "PRINTING", "PAUSED"] } } }),
      getInventoryLevels(business.id),
      prisma.payment.aggregate({ where: { order: { businessId: business.id } }, _sum: { amount: true } }),
      prisma.expense.aggregate({ where: { businessId: business.id }, _sum: { amount: true } }),
      getDashboardAttention(business.id),
    ]);
    attention = pending;
    lowStock = stock.filter(material => material.low).length;
    const balance = Number(payments._sum.amount ?? 0) - Number(expenses._sum.amount ?? 0);
    summary = [
      { label: "Pedidos activos", value: String(orders), detail: orders ? "Requieren seguimiento" : "Sin pedidos pendientes" },
      { label: "Trabajos pendientes", value: String(jobs), detail: "En cola, imprimiendo o pausados" },
      { label: "Materiales por reponer", value: String(lowStock), detail: "Materiales activos en su mínimo o por debajo" },
      { label: "Balance de caja acumulado", value: formatMoney(balance, business.currencyCode), detail: "Cobros menos gastos de todo el historial" },
    ];
  }
  return (
    <div className="mx-auto max-w-7xl space-y-8 px-5 py-8 md:px-8 lg:px-10 lg:py-10">
      {business ? <DashboardAttention {...attention} lowStock={lowStock} /> : <section className="surface-card space-y-3 p-5"><h1 className="text-2xl font-semibold">Prepara tu taller</h1><p className="text-sm text-muted">Configura el negocio para ver tus pendientes y comenzar a operar.</p><Link href="/configuracion" className="inline-flex min-h-11 items-center font-semibold text-brand-700">Configurar taller<ArrowRight aria-hidden="true" className="ml-2 size-4" /></Link></section>}

      <section aria-labelledby="summary-title">
        <div className="mb-4 flex items-end justify-between gap-4">
          <div>
            <p className="section-kicker">Resumen</p>
            <h2 id="summary-title" className="section-title">
              Así está tu operación
            </h2>
          </div>
          <span className="text-right text-xs font-medium text-muted">Estado actual · Caja acumulada</span>
        </div>
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          {summary.map((item, index) => (
            <Link href={["/pedidos", "/produccion", "/inventario?stock=bajo", "/finanzas"][index]} key={item.label} className={`dashboard-metric-card metric-${index} p-4 sm:p-5`}>
              <div className="flex items-start justify-between gap-4">
                <p className="text-sm font-medium text-muted">{item.label}</p>
                <span
                  aria-hidden="true"
                  className={`size-2.5 rounded-full ${
                    index === 3 ? "bg-accent-500" : "bg-brand-500"
                  }`}
                />
              </div>
              <p className="mt-4 text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
                {item.value}
              </p>
              <p className="mt-2 text-xs text-muted">{item.detail}</p>
            </Link>
          ))}
        </div>
      </section>

      <section aria-labelledby="quick-actions-title" className="space-y-4">
        <h2 id="quick-actions-title" className="section-title">Acciones frecuentes</h2>
        <nav aria-label="Acciones frecuentes" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[
            { href: "/calculadora", label: "Calcular precio", hint: "Costo real y margen", icon: Calculator, tone: "blue" },
            { href: "/catalogo/nuevo", label: "Crear producto", hint: "Añade una pieza", icon: PackagePlus, tone: "orange" },
            { href: "/pedidos", label: "Ver pedidos", hint: "Revisa avances", icon: ClipboardList, tone: "green" },
            { href: "/productos", label: "Catálogo público", hint: "Lo que verá tu cliente", icon: ExternalLink, tone: "slate" },
          ].map(({ href, label, hint, icon: Icon, tone }) => <Link key={href} href={href} className="dashboard-action-card flex min-h-28 flex-col justify-between gap-3 p-4 sm:p-5"><span className={`dashboard-action-icon ${tone}`}><Icon aria-hidden="true" className="size-5" /></span><span><strong className="block text-sm font-semibold text-ink">{label}</strong><span className="mt-1 block text-xs text-muted">{hint}</span></span></Link>)}
        </nav>
      </section>
      <aside className="dashboard-welcome relative overflow-hidden rounded-3xl p-5 text-white sm:p-6"><div className="relative z-10"><p className="flex items-center gap-2 text-sm font-semibold text-sky-200"><Sparkles aria-hidden="true" className="size-4" />Tu centro de operación</p><p className="mt-2 text-sm leading-6 text-sky-100">Materiales, costos, productos y pedidos en un solo lugar para que tu taller avance con claridad.</p></div></aside>
    </div>
  );
}
