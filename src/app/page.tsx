import Image from "next/image";
import { logout } from "./actions/auth";

const navigation = [
  { label: "Inicio", shortLabel: "IN", active: true },
  { label: "Catálogo", shortLabel: "CA" },
  { label: "Inventario", shortLabel: "IV" },
  { label: "Cotizaciones", shortLabel: "CO" },
  { label: "Pedidos", shortLabel: "PE" },
  { label: "Producción", shortLabel: "PR" },
  { label: "Finanzas", shortLabel: "FI" },
];

const summary = [
  { label: "Pedidos activos", value: "0", detail: "Sin pedidos pendientes" },
  { label: "En producción", value: "0", detail: "La cola está disponible" },
  { label: "Material registrado", value: "0 g", detail: "Agrega tu primera compra" },
  { label: "Balance del mes", value: "$0", detail: "Aún no hay movimientos" },
];

const setupSteps = [
  {
    title: "Configura tu negocio",
    description: "Define moneda, costos base y preferencias de operación.",
    action: "Comenzar",
  },
  {
    title: "Registra tu primera impresora",
    description: "Puedes omitir este paso mientras eliges el equipo.",
    action: "Registrar",
  },
  {
    title: "Agrega materiales",
    description: "Controla filamentos, resinas y otros consumibles.",
    action: "Agregar",
  },
  {
    title: "Crea un producto",
    description: "Calcula su costo real antes de asignar un precio.",
    action: "Crear",
  },
];

export default function Home() {
  return (
    <div className="min-h-screen bg-canvas text-ink">
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-72 flex-col border-r border-white/10 bg-brand-950 px-5 py-6 text-white lg:flex">
        <div className="flex h-16 items-center px-2">
          <Image
            src="/brand/nexus-horizontal-dark.svg"
            alt="Nexus"
            width={160}
            height={96}
            priority
            className="h-16 w-auto object-contain object-left"
          />
        </div>

        <nav aria-label="Navegación principal" className="mt-8 space-y-1.5">
          {navigation.map((item) => (
            <a
              key={item.label}
              href="#"
              aria-current={item.active ? "page" : undefined}
              className={`group flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium transition-colors ${
                item.active
                  ? "bg-white/12 text-white"
                  : "text-sky-100/70 hover:bg-white/8 hover:text-white"
              }`}
            >
              <span
                aria-hidden="true"
                className={`grid size-8 place-items-center rounded-lg text-[0.65rem] font-bold tracking-wider ${
                  item.active
                    ? "bg-brand-500 text-white"
                    : "bg-white/8 text-sky-100/70 group-hover:bg-white/12"
                }`}
              >
                {item.shortLabel}
              </span>
              {item.label}
            </a>
          ))}
        </nav>

        <div className="mt-auto rounded-2xl border border-white/10 bg-white/6 p-4">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-sky-200/70">
            Taller
          </p>
          <p className="mt-2 text-sm font-semibold">Configuración inicial</p>
          <p className="mt-1 text-xs leading-5 text-sky-100/60">
            Completa los datos básicos para comenzar a calcular y producir.
          </p>
          <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-white/10">
            <div className="h-full w-1/5 rounded-full bg-accent-500" />
          </div>
          <p className="mt-2 text-xs text-sky-100/60">20% preparado</p>
        </div>
      </aside>

      <main className="min-h-screen lg:pl-72">
        <header className="border-b border-line bg-white/90 px-5 py-4 backdrop-blur md:px-8 lg:px-10">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
            <Image
              src="/brand/nexus-horizontal.svg"
              alt="Nexus"
              width={120}
              height={46}
              priority
              className="h-11 w-auto object-contain object-left lg:hidden"
            />
            <div className="hidden lg:block">
              <p className="text-sm font-medium text-muted">Panel de operación</p>
              <h1 className="text-xl font-semibold tracking-tight">Inicio</h1>
            </div>
            <div className="flex items-center gap-3">
              <div className="hidden text-right sm:block">
                <p className="text-sm font-semibold">Nexus 3D</p>
                <p className="text-xs text-muted">Administrador</p>
              </div>
              <div className="grid size-10 place-items-center rounded-full bg-brand-100 text-sm font-bold text-brand-800">
                N3
              </div>
              <form action={logout}>
                <button
                  type="submit"
                  className="rounded-lg border border-line px-3 py-2 text-xs font-semibold text-muted transition hover:border-brand-300 hover:bg-brand-50 hover:text-brand-800"
                >
                  Salir
                </button>
              </form>
            </div>
          </div>
        </header>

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
                Nexus reúne tus materiales, costos, productos y pedidos para que
                cada decisión tenga números claros detrás.
              </p>
              <button className="mt-7 rounded-xl bg-accent-500 px-5 py-3 text-sm font-bold text-brand-950 shadow-lg shadow-black/15 transition hover:bg-accent-400">
                Configurar mi taller
              </button>
            </div>
            <Image
              src="/brand/nexus-symbol-mono.svg"
              alt=""
              aria-hidden="true"
              width={300}
              height={280}
              className="absolute -bottom-20 -right-14 w-64 rotate-[-8deg] opacity-[0.08] md:right-5 md:w-80"
            />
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
                    <button className="self-start rounded-lg border border-line px-3.5 py-2 text-xs font-semibold text-brand-800 transition hover:border-brand-300 hover:bg-brand-50 sm:self-center">
                      {step.action}
                    </button>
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
                Incluye material, tiempo de máquina, energía, trabajo, desperdicio
                y margen antes de cotizar.
              </p>
              <button className="mt-6 w-full rounded-xl bg-brand-950 px-4 py-3 text-sm font-semibold text-white transition hover:bg-brand-900">
                Calcular un producto
              </button>
              <p className="mt-3 text-center text-xs text-muted">
                Disponible al completar la configuración
              </p>
            </aside>
          </section>
        </div>
      </main>
    </div>
  );
}
