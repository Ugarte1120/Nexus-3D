import Link from "next/link";
import { ArrowRight, Calculator, ClipboardList, ExternalLink, PackagePlus, Sparkles } from "lucide-react";
import { getPrisma } from "@/db/client";
import { getPrimaryBusiness } from "@/db/primary-business";
import { formatMoney } from "@/domain/operations/format";
import { requireAuthenticatedUser } from "@/lib/auth/require-authenticated-user";

export default async function Home() {
  await requireAuthenticatedUser();
  const business = await getPrimaryBusiness();
  let summary = [
    { label: "Pedidos activos", value: "0", detail: "Sin pedidos pendientes" },
    { label: "En producción", value: "0", detail: "La cola está disponible" },
    { label: "Material registrado", value: "0", detail: "Sin movimientos" },
    { label: "Balance", value: "$0", detail: "Aún no hay movimientos" },
  ];

  if (business) {
    const prisma = getPrisma();
    const [orders, jobs, stock, payments, expenses] = await Promise.all([
      prisma.order.count({ where: { businessId: business.id, status: { notIn: ["COMPLETED", "CANCELLED"] } } }),
      prisma.productionJob.count({ where: { orderItem: { order: { businessId: business.id } }, status: { in: ["QUEUED", "PRINTING", "PAUSED"] } } }),
      prisma.inventoryMovement.aggregate({ where: { material: { businessId: business.id } }, _sum: { quantityDelta: true } }),
      prisma.payment.aggregate({ where: { order: { businessId: business.id } }, _sum: { amount: true } }),
      prisma.expense.aggregate({ where: { businessId: business.id }, _sum: { amount: true } }),
    ]);
    const balance = Number(payments._sum.amount ?? 0) - Number(expenses._sum.amount ?? 0);
    summary = [
      { label: "Pedidos activos", value: String(orders), detail: orders ? "Requieren seguimiento" : "Sin pedidos pendientes" },
      { label: "En producción", value: String(jobs), detail: jobs ? "Trabajos en la cola" : "La cola está disponible" },
      { label: "Material registrado", value: Number(stock._sum.quantityDelta ?? 0).toFixed(3), detail: "Existencia neta acumulada" },
      { label: "Balance", value: formatMoney(balance, business.currencyCode), detail: "Ingresos menos gastos" },
    ];
  }
  return (
    <div className="mx-auto max-w-7xl space-y-8 px-5 py-8 md:px-8 lg:px-10 lg:py-10">
      <section className="dashboard-welcome relative overflow-hidden rounded-[2rem] px-6 py-7 text-white shadow-[0_24px_70px_-35px_rgba(0,32,64,0.8)] sm:px-8 sm:py-9 lg:px-10 lg:py-11">
        <div className="relative z-10 max-w-2xl">
          <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-sky-200"><Sparkles aria-hidden="true" className="size-4" />Tu centro de operación</p>
          <h2 className="mt-4 max-w-xl text-3xl font-semibold tracking-[-0.04em] sm:text-4xl lg:text-5xl">Convierte cada impresión en una mejor decisión.</h2>
          <p className="mt-4 max-w-xl text-sm leading-6 text-sky-100/80 sm:text-base sm:leading-7">Materiales, costos, productos y pedidos en un solo lugar para que tu taller avance con claridad.</p>
          <Link href="/calculadora" className="mt-6 inline-flex min-h-12 items-center gap-2 rounded-xl bg-accent-500 px-5 py-3 text-sm font-bold text-on-accent shadow-lg shadow-black/20 transition hover:bg-accent-400">Calcular un precio<ArrowRight aria-hidden="true" className="size-4" /></Link>
        </div>
        <div className="dashboard-welcome-shape" aria-hidden="true"><span /><span /><span /></div>
      </section>

      <header><p className="section-kicker">Siguiente paso</p><h2 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">¿Qué hacemos hoy?</h2><p className="mt-2 text-sm text-muted">Tus tareas del taller, a un toque.</p></header>
      <nav aria-label="Acciones frecuentes" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { href: "/calculadora", label: "Calcular precio", hint: "Costo real y margen", icon: Calculator, tone: "blue" },
          { href: "/catalogo/nuevo", label: "Crear producto", hint: "Añade una pieza", icon: PackagePlus, tone: "orange" },
          { href: "/pedidos", label: "Ver pedidos", hint: "Revisa avances", icon: ClipboardList, tone: "green" },
          { href: "/productos", label: "Catálogo público", hint: "Lo que verá tu cliente", icon: ExternalLink, tone: "slate" },
        ].map(({ href, label, hint, icon: Icon, tone }) => <Link key={href} href={href} className="dashboard-action-card group flex min-h-28 flex-col justify-between p-4 transition hover:-translate-y-0.5 sm:p-5"><span className={`dashboard-action-icon ${tone}`}><Icon aria-hidden="true" className="size-5" /></span><span><strong className="block text-sm font-semibold text-ink">{label}</strong><span className="mt-1 block text-xs text-muted">{hint}</span></span></Link>)}
      </nav>

      <section aria-labelledby="summary-title">
        <div className="mb-4 flex items-end justify-between gap-4">
          <div>
            <p className="section-kicker">Resumen</p>
            <h2 id="summary-title" className="section-title">
              Así está tu operación
            </h2>
          </div>
          <span className="text-xs font-medium text-muted">Hoy</span>
        </div>
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          {summary.map((item, index) => (
            <Link href={["/pedidos", "/produccion", "/inventario", "/finanzas"][index]} key={item.label} className={`dashboard-metric-card metric-${index} p-4 sm:p-5`}>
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

      <aside aria-labelledby="calculator-tip-title" className="dashboard-tip flex flex-col gap-5 rounded-3xl p-5 text-white sm:p-6 lg:flex-row lg:items-center lg:justify-between lg:gap-8">
        <div className="flex min-w-0 items-start gap-4">
          <span className="grid size-12 shrink-0 place-items-center rounded-2xl border border-white/10 bg-white/10 text-sky-200">
            <Calculator aria-hidden="true" className="size-6" />
          </span>
          <div className="min-w-0">
            <h2 id="calculator-tip-title" className="text-lg font-semibold tracking-tight sm:text-xl">Cotiza con tus costos reales</h2>
            <p className="mt-1.5 text-sm leading-6 text-sky-100/80">Incluye materiales, tiempo y margen en cada cálculo.</p>
          </div>
        </div>
        <Link href="/calculadora" className="inline-flex min-h-12 w-full shrink-0 items-center justify-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-semibold text-brand-900 transition hover:bg-sky-50 lg:w-auto">
          Abrir calculadora<ArrowRight aria-hidden="true" className="size-4" />
        </Link>
      </aside>
    </div>
  );
}
