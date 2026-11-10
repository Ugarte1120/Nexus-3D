import type { Metadata } from "next";
import { getPrisma } from "@/db/client";
import { PrinterStatus } from "@/generated/prisma/enums";
import { requireAuthenticatedUser } from "@/lib/auth/require-authenticated-user";
import { BusinessSettingsForm } from "./business-settings-form";
import { PrinterForm } from "./printer-form";
import { updatePrinterStatus } from "./actions";

export const metadata: Metadata = { title: "Configuración" };

const statusLabels: Record<PrinterStatus, string> = {
  PLANNED: "Planeada",
  AVAILABLE: "Disponible",
  PRINTING: "Imprimiendo",
  MAINTENANCE: "Mantenimiento",
  OUT_OF_SERVICE: "Fuera de servicio",
};

export default async function ConfigurationPage({
  searchParams,
}: {
  searchParams: Promise<{ setup?: string }>;
}) {
  await requireAuthenticatedUser();
  const { setup } = await searchParams;
  const prisma = getPrisma();

  const [business, technologies] = await Promise.all([
    prisma.business.findFirst({
      orderBy: { createdAt: "asc" },
      include: {
        printers: {
          include: { technologyProfile: true },
          orderBy: { createdAt: "desc" },
        },
      },
    }),
    prisma.technologyProfile.findMany({
      where: { isActive: true },
      orderBy: [{ isBuiltIn: "desc" }, { name: "asc" }],
      select: { id: true, name: true },
    }),
  ]);

  const initialValues = {
    name: business?.name ?? "Nexus 3D",
    currencyCode: business?.currencyCode ?? "MXN",
    locale: business?.locale ?? "es-MX",
    timezone: business?.timezone ?? "America/Mexico_City",
    electricityRate: business?.electricityRate.toString() ?? "0",
    laborHourlyCost: business?.laborHourlyCost.toString() ?? "0",
    defaultMarginPercent: business
      ? (business.defaultMarginBasisPoints / 100).toString()
      : "30",
  };

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-5 py-8 md:px-8 lg:px-10 lg:py-10">
      {setup === "required" ? (
        <div
          role="status"
          className="rounded-2xl border border-accent-400 bg-accent-100 px-5 py-4 text-sm font-medium text-accent-700"
        >
          Configura y guarda primero los datos del negocio. Después podrás usar
          inventario, catálogo, cotizaciones, pedidos, producción y finanzas.
        </div>
      ) : null}
      <section>
        <p className="section-kicker">Taller</p>
        <h2 className="mt-2 text-3xl font-semibold tracking-[-0.035em] text-ink">
          Configuración operativa
        </h2>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-muted">
          Define los costos base del negocio y registra los equipos que participarán
          en los cálculos y la producción.
        </p>
      </section>

      <section className="surface-card overflow-hidden">
        <div className="border-b border-line px-6 py-5 md:px-8">
          <p className="section-kicker">Negocio</p>
          <h3 className="section-title">Datos y costos predeterminados</h3>
        </div>
        <div className="px-6 py-6 md:px-8">
          <BusinessSettingsForm initialValues={initialValues} />
        </div>
      </section>

      <section id="impresoras" className="scroll-mt-6 space-y-6">
        <div className="surface-card overflow-hidden">
          <div className="border-b border-line px-6 py-5 md:px-8">
            <p className="section-kicker">Equipos</p>
            <h3 className="section-title">Registrar una impresora</h3>
          </div>
          <div className="px-6 py-6 md:px-8">
            <PrinterForm
              businessConfigured={Boolean(business)}
              technologies={technologies}
            />
          </div>
        </div>

        <div className="surface-card overflow-hidden">
          <div className="flex items-center justify-between gap-4 border-b border-line px-6 py-5 md:px-8">
            <div>
              <p className="section-kicker">Inventario de equipos</p>
              <h3 className="section-title">Impresoras registradas</h3>
            </div>
            <span className="rounded-full bg-brand-50 px-3 py-1 text-xs font-bold text-brand-700">
              {business?.printers.length ?? 0}
            </span>
          </div>

          {business?.printers.length ? (
            <div className="divide-y divide-line">
              {business.printers.map((printer) => (
                <article
                  key={printer.id}
                  className="grid gap-4 px-6 py-5 md:grid-cols-[1fr_auto] md:items-center md:px-8"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="font-semibold text-ink">{printer.name}</h4>
                      <span className="rounded-full bg-canvas px-2.5 py-1 text-xs font-medium text-muted">
                        {printer.technologyProfile.name}
                      </span>
                    </div>
                    <p className="mt-2 text-sm text-muted">
                      {[printer.manufacturer, printer.model].filter(Boolean).join(" · ") ||
                        "Fabricante y modelo no especificados"}
                    </p>
                    <p className="mt-1 text-xs text-muted">
                      {printer.powerWatts ? `${printer.powerWatts} W` : "Potencia pendiente"}
                      {" · "}
                      {business.currencyCode} {printer.machineHourlyCost.toString()} por hora
                    </p>
                  </div>
                  <form action={updatePrinterStatus} className="flex items-center gap-2">
                    <input type="hidden" name="printerId" value={printer.id} />
                    <label className="sr-only" htmlFor={`status-${printer.id}`}>
                      Estado de {printer.name}
                    </label>
                    <select
                      id={`status-${printer.id}`}
                      name="status"
                      defaultValue={printer.status}
                      className="h-10 rounded-lg border border-line bg-surface px-3 text-xs font-semibold text-ink"
                    >
                      {Object.entries(statusLabels).map(([value, label]) => (
                        <option key={value} value={value}>
                          {label}
                        </option>
                      ))}
                    </select>
                    <button
                      type="submit"
                      className="h-10 rounded-lg border border-line px-3 text-xs font-semibold text-brand-800 transition hover:border-brand-300 hover:bg-brand-50"
                    >
                      Actualizar
                    </button>
                  </form>
                </article>
              ))}
            </div>
          ) : (
            <div className="px-6 py-12 text-center md:px-8">
              <p className="text-sm font-semibold text-ink">Aún no hay impresoras</p>
              <p className="mt-2 text-sm text-muted">
                Registra el primer equipo para preparar los costos de producción.
              </p>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
