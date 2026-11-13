"use server";

import { unstable_rethrow } from "next/navigation";
import type { OperationState } from "@/domain/operations/status-actions";
import { addPayment } from "./actions";

const publicErrors = new Set([
  "El cobro supera el saldo pendiente del pedido.",
  "No se puede cobrar un pedido cancelado.",
  "La referencia de cobro ya se utilizó con otros datos.",
]);

export async function submitPayment(_previous: OperationState, data: FormData): Promise<OperationState> {
  try {
    await addPayment(data);
    return { status: "success", message: "Cobro registrado correctamente." };
  } catch (error) {
    unstable_rethrow(error);
    const message = error instanceof Error ? error.message : "";
    if (publicErrors.has(message)) return { status: "error", message };
    if (message.startsWith("amount ")) return { status: "error", message: "Introduce un importe mayor que cero con un máximo de dos decimales." };
    if (message === "note is too long") return { status: "error", message: "La referencia o nota no puede superar los 500 caracteres." };
    if (message === "Order not found") return { status: "error", message: "El pedido ya no está disponible. Actualiza la página." };
    return { status: "error", message: "No se pudo registrar el cobro. Inténtalo de nuevo; si el problema continúa, actualiza la página." };
  }
}
