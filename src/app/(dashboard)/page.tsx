import Link from "next/link";
import { getPrisma } from "@/db/client";
import { getPrimaryBusiness } from "@/db/primary-business";
import { formatMoney } from "@/domain/operations/format";
import { requireAuthenticatedUser } from "@/lib/auth/require-authenticated-user";

const setupSteps = [
  {
    title: "Configura tu negocio",
    description: "Define moneda, costos base y preferencias de operación.",
    action: "Configurar",
    href: "/configuracion",
  },
  {
    title: "Registra tu primera impresora",
    description: "Puedes omitir este paso mientras eliges el equipo.",
    action: "Registrar",
    href: "/configuracion#impresoras",
  },
  {
    title: "Agrega materiales",
    description: "Controla filamentos, resinas y otros consumibles.",
    action: "Ir a inventario",
    href: "/inventario",
  },
  {
    title: "Crea un producto",
    description: "Calcula su costo real antes de asignar un precio.",
    action: "Ir al catálogo",
    href: "/catalogo",
  },
];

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
      <section className="hero-panel relative overflow-hidden rounded-3xl px-6 py-8 text-white shadow-[0_24px_70px_-36px_rgba(0,32,64,0.75)] md:px-9 md:py-10">
        <div className="relative z-10 max-w-2xl">
          <span className="inline-flex rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-sky-100">
            Tu centro de operación
          </span>
          <h2 className="mt-5 text-3xl font-semibold tracking-[-0.035em] md:text-4xl">
            Construye una operación rentable desde la primera impresión.
          </h2>
          <p className="mt-4 max-w-xl text-sm leading-6 text-sky-100/75 md:text-base md:leading-7">
            Nexus reúne tus materiales, costos, productos y pedidos para que cada
            decisión tenga números claros detrás.
          </p>
          <Link
            href="/configuracion"
            className="mt-7 inline-flex rounded-xl bg-accent-500 px-5 py-3 text-sm font-bold text-on-accent shadow-lg shadow-black/15 transition hover:bg-accent-400"
          >
            Configurar mi taller
          </Link>
        </div>
        <div className="hero-contours" aria-hidden="true">
          <span />
          <span />
          <span />
          <span />
        </div>
      </section>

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
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {summary.map((item, index) => (
            <article key={item.label} className="surface-card p-5">
              <div className="flex items-start justify-between gap-4">
                <p className="text-sm font-medium text-muted">{item.label}</p>
                <span
                  aria-hidden="true"
                  className={`size-2.5 rounded-full ${
                    index === 3 ? "bg-accent-500" : "bg-brand-500"
                  }`}
                />
              </div>
              <p className="mt-5 text-3xl font-semibold tracking-tight text-ink">
                {item.value}
              </p>
              <p className="mt-2 text-xs text-muted">{item.detail}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="grid gap-6 xl:grid-cols-[1.35fr_0.65fr]">
        <div className="surface-card overflow-hidden">
          <div className="border-b border-line px-6 py-5">
            <p className="section-kicker">Primeros pasos</p>
            <h2 className="section-title">Prepara tu espacio de trabajo</h2>
          </div>
          <div className="divide-y divide-line">
            {setupSteps.map((step, index) => (
              <div
                key={step.title}
                className="flex flex-col gap-4 px-6 py-5 sm:flex-row sm:items-center"
              >
                <span className="grid size-9 shrink-0 place-items-center rounded-full bg-brand-50 text-sm font-bold text-brand-700">
                  {index + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <h3 className="text-sm font-semibold text-ink">{step.title}</h3>
                  <p className="mt-1 text-sm leading-5 text-muted">
                    {step.description}
                  </p>
                </div>
                {step.href ? (
                  <Link
                    href={step.href}
                    className="self-start rounded-lg border border-line px-3.5 py-2 text-xs font-semibold text-brand-800 transition hover:border-brand-300 hover:bg-brand-50 sm:self-center"
                  >
                    {step.action}
                  </Link>
                ) : (
                  <button
                    type="button"
                    disabled
                    className="self-start cursor-not-allowed rounded-lg border border-line bg-canvas px-3.5 py-2 text-xs font-semibold text-muted/70 sm:self-center"
                  >
                    {step.action}
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>

        <aside className="surface-card p-6">
          <div className="grid size-11 place-items-center rounded-2xl bg-accent-100 text-sm font-extrabold text-accent-700">
            $
          </div>
          <p className="section-kicker mt-6">Calculadora</p>
          <h2 className="section-title">El precio empieza por el costo real</h2>
          <p className="mt-3 text-sm leading-6 text-muted">
            Incluye material, tiempo de máquina, energía, trabajo, desperdicio y
            margen antes de cotizar.
          </p>
          <Link
            href="/calculadora"
            className="mt-6 inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-brand-700 px-4 py-3 text-sm font-semibold text-white transition hover:bg-brand-800"
          >
            Abrir calculadora
          </Link>
          <p className="mt-3 text-center text-xs text-muted">
            Cotiza sin crear un producto ni guardar registros
          </p>
        </aside>
      </section>
    </div>
  );
}
