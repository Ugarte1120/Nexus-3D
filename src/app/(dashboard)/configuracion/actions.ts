"use server";

import { revalidatePath, updateTag } from "next/cache";
import { getPrisma } from "@/db/client";
import { PRIMARY_BUSINESS_CACHE_TAG } from "@/db/primary-business";
import {
  marginBasisPoints,
  nonNegativeDecimal,
  optionalNonNegativeDecimal,
  optionalPositiveInteger,
  optionalText,
  requiredText,
} from "@/domain/workshop/validate-settings";
import { PrinterStatus } from "@/generated/prisma/enums";
import { requireAuthenticatedUser } from "@/lib/auth/require-authenticated-user";

export type WorkshopFormState = {
  status?: "error" | "success";
  message?: string;
};

function errorState(message: string): WorkshopFormState {
  return { status: "error", message };
}

function isPrinterStatus(value: unknown): value is PrinterStatus {
  return (
    typeof value === "string" &&
    Object.values(PrinterStatus).some((status) => status === value)
  );
}

export async function saveBusinessSettings(
  _previousState: WorkshopFormState,
  formData: FormData,
): Promise<WorkshopFormState> {
  await requireAuthenticatedUser();
  const prisma = getPrisma();

  const name = requiredText(formData.get("name"), "El nombre del negocio", 120);
  if (!name.success) return errorState(name.message);

  const currencyCode = requiredText(formData.get("currencyCode"), "La moneda", 3);
  if (!currencyCode.success) return errorState(currencyCode.message);
  const normalizedCurrency = currencyCode.data.toUpperCase();
  if (!/^[A-Z]{3}$/.test(normalizedCurrency)) {
    return errorState("La moneda debe usar un código ISO de tres letras.");
  }

  const locale = requiredText(formData.get("locale"), "La configuración regional", 20);
  if (!locale.success) return errorState(locale.message);

  const timezone = requiredText(formData.get("timezone"), "La zona horaria", 80);
  if (!timezone.success) return errorState(timezone.message);
  try {
    new Intl.DateTimeFormat("es-MX", { timeZone: timezone.data });
  } catch {
    return errorState("La zona horaria seleccionada no es válida.");
  }

  const electricityRate = nonNegativeDecimal(
    formData.get("electricityRate"),
    "La tarifa eléctrica",
  );
  if (!electricityRate.success) return errorState(electricityRate.message);

  const laborHourlyCost = nonNegativeDecimal(
    formData.get("laborHourlyCost"),
    "El costo de mano de obra",
  );
  if (!laborHourlyCost.success) return errorState(laborHourlyCost.message);

  const defaultMargin = marginBasisPoints(formData.get("defaultMarginPercent"));
  if (!defaultMargin.success) return errorState(defaultMargin.message);

  try {
    const existingBusiness = await prisma.business.findFirst({
      orderBy: { createdAt: "asc" },
      select: { id: true },
    });
    const data = {
      name: name.data,
      currencyCode: normalizedCurrency,
      locale: locale.data,
      timezone: timezone.data,
      electricityRate: electricityRate.data,
      laborHourlyCost: laborHourlyCost.data,
      defaultMarginBasisPoints: defaultMargin.data,
    };

    if (existingBusiness) {
      await prisma.business.update({
        where: { id: existingBusiness.id },
        data,
      });
    } else {
      await prisma.business.create({ data });
    }

    updateTag(PRIMARY_BUSINESS_CACHE_TAG);
    revalidatePath("/configuracion");
    return { status: "success", message: "Configuración guardada correctamente." };
  } catch (error) {
    console.error("Unable to save business settings", error);
    return errorState("No fue posible guardar la configuración. Intenta nuevamente.");
  }
}

export async function createPrinter(
  _previousState: WorkshopFormState,
  formData: FormData,
): Promise<WorkshopFormState> {
  await requireAuthenticatedUser();
  const prisma = getPrisma();

  const name = requiredText(formData.get("name"), "El nombre de la impresora", 100);
  if (!name.success) return errorState(name.message);
  const manufacturer = optionalText(formData.get("manufacturer"), "El fabricante", 100);
  if (!manufacturer.success) return errorState(manufacturer.message);
  const model = optionalText(formData.get("model"), "El modelo", 100);
  if (!model.success) return errorState(model.message);
  const acquisitionCost = optionalNonNegativeDecimal(
    formData.get("acquisitionCost"),
    "El costo de adquisición",
  );
  if (!acquisitionCost.success) return errorState(acquisitionCost.message);
  const powerWatts = optionalPositiveInteger(formData.get("powerWatts"), "La potencia");
  if (!powerWatts.success) return errorState(powerWatts.message);
  const machineHourlyCost = nonNegativeDecimal(
    formData.get("machineHourlyCost"),
    "El costo por hora",
  );
  if (!machineHourlyCost.success) return errorState(machineHourlyCost.message);

  const technologyProfileId = formData.get("technologyProfileId");
  if (typeof technologyProfileId !== "string" || !technologyProfileId) {
    return errorState("Selecciona una tecnología de impresión.");
  }

  const status = formData.get("status");
  if (!isPrinterStatus(status)) {
    return errorState("Selecciona un estado válido.");
  }

  try {
    const [business, technology] = await Promise.all([
      prisma.business.findFirst({
        orderBy: { createdAt: "asc" },
        select: { id: true },
      }),
      prisma.technologyProfile.findFirst({
        where: { id: technologyProfileId, isActive: true },
        select: { id: true },
      }),
    ]);

    if (!business) {
      return errorState("Guarda primero la configuración del negocio.");
    }
    if (!technology) {
      return errorState("La tecnología seleccionada ya no está disponible.");
    }

    await prisma.printer.create({
      data: {
        businessId: business.id,
        technologyProfileId: technology.id,
        name: name.data,
        manufacturer: manufacturer.data,
        model: model.data,
        status,
        acquisitionCost: acquisitionCost.data,
        powerWatts: powerWatts.data,
        machineHourlyCost: machineHourlyCost.data,
      },
    });

    revalidatePath("/configuracion");
    return { status: "success", message: "Impresora registrada correctamente." };
  } catch (error) {
    console.error("Unable to create printer", error);
    return errorState("No fue posible registrar la impresora. Intenta nuevamente.");
  }
}

export type PrinterStatusFormState = WorkshopFormState & { printerStatus?: PrinterStatus };

export async function updatePrinterStatus(
  _previousState: PrinterStatusFormState,
  formData: FormData,
): Promise<PrinterStatusFormState> {
  await requireAuthenticatedUser();
  const prisma = getPrisma();

  const printerId = formData.get("printerId");
  const status = formData.get("status");
  if (typeof printerId !== "string" || !printerId || !isPrinterStatus(status)) {
    return errorState("Selecciona una impresora y un estado válido.");
  }

  try {
    const business = await prisma.business.findFirst({
      orderBy: { createdAt: "asc" },
      select: { id: true },
    });
    if (!business) return errorState("Configura el negocio antes de actualizar una impresora.");

    const result = await prisma.printer.updateMany({
      where: { id: printerId, businessId: business.id },
      data: { status },
    });
    if (result.count !== 1) return errorState("La impresora ya no está disponible. Recarga la página e inténtalo nuevamente.");
    revalidatePath("/configuracion");
    revalidatePath("/produccion");
    return { status: "success", message: "Estado de la impresora actualizado correctamente.", printerStatus: status };
  } catch (error) {
    console.error("Unable to update printer status", error);
    return errorState("No fue posible actualizar el estado. Intenta nuevamente.");
  }
}
