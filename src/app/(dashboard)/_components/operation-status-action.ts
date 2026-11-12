"use server";

import { unstable_rethrow } from "next/navigation";
import type { OperationState } from "@/domain/operations/status-actions";
import { updateOrderStatus } from "../pedidos/actions";
import { updateProductionStatus } from "../produccion/actions";

const publicErrors = new Set([
  "Los pedidos finalizados no pueden reabrirse.",
  "Cancela primero los trabajos de producción pendientes.",
  "El pedido todavía tiene producción pendiente.",
  "Solo se puede entregar un pedido listo.",
  "Un pedido con producción no puede volver a ese estado.",
  "La transición de producción no está permitida. Los trabajos finalizados no pueden reabrirse.",
  "No se puede modificar la producción de un pedido finalizado.",
  "No hay material suficiente para completar la producción.",
]);

export async function submitOperationStatus(_previous: OperationState, data: FormData): Promise<OperationState> {
  try {
    if (data.get("kind") === "order") await updateOrderStatus(data);
    else if (data.get("kind") === "production") await updateProductionStatus(data);
    else return { status: "error", message: "La operación no es válida." };
    return { status: "success", message: "Estado actualizado correctamente." };
  } catch (error) {
    unstable_rethrow(error);
    return { status: "error", message: error instanceof Error && publicErrors.has(error.message) ? error.message : "No se pudo actualizar el estado. Actualiza la página e inténtalo de nuevo." };
  }
}
