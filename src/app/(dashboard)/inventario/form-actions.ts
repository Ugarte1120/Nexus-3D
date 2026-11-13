"use server";

import { unstable_rethrow } from "next/navigation";
import type { OperationState } from "@/domain/operations/status-actions";
import { addInventoryMovement, createMaterial } from "./actions";

function inventoryError(error: unknown): OperationState {
  unstable_rethrow(error);
  const message = error instanceof Error ? error.message : "";
  if (message === "No hay material suficiente para registrar la salida.") return { status: "error", message };
  if (message === "Material not found") return { status: "error", message: "El material ya no está disponible. Actualiza la página y selecciónalo de nuevo." };
  if (message.startsWith("quantity ")) return { status: "error", message: "Revisa el campo cantidad: introduce un valor mayor que cero con un máximo de tres decimales." };
  if (message.startsWith("reorderPoint ")) return { status: "error", message: "Revisa el campo mínimo de reposición: introduce cero o un valor positivo con un máximo de dos decimales." };
  if (message.startsWith("unitCost ")) return { status: "error", message: "Revisa el campo costo unitario: introduce cero o un valor positivo." };
  const labels: Record<string, string> = { name: "nombre", category: "categoría", unitCost: "costo unitario", reorderPoint: "mínimo de reposición", quantity: "cantidad", note: "nota", brand: "marca", color: "color", materialId: "material" };
  const field = /^(\w+) (?:is required|is too long|must be numeric|must have at most \d+ decimal places|is outside its allowed range)$/.exec(message)?.[1];
  if (field && labels[field]) return { status: "error", message: `Revisa el campo ${labels[field]}. Comprueba su valor y el formato indicado.` };
  if (message === "Invalid measurement unit" || message === "Invalid movement type") return { status: "error", message: "Selecciona una unidad y un tipo de movimiento válidos." };
  return { status: "error", message: "No se pudo completar la operación. Tus datos se conservan. Comprueba las existencias antes de reintentar." };
}

export async function submitMaterial(_previous: OperationState, data: FormData): Promise<OperationState> {
  try {
    await createMaterial(data);
    return { status: "success", message: "Material guardado. Ya puedes registrar sus existencias." };
  } catch (error) { return inventoryError(error); }
}

export async function submitInventoryMovement(_previous: OperationState, data: FormData): Promise<OperationState> {
  try {
    await addInventoryMovement(data);
    return { status: "success", message: "Movimiento registrado. Las existencias se han actualizado." };
  } catch (error) { return inventoryError(error); }
}
