import type { OrderStatus, ProductionStatus } from "@/generated/prisma/enums";
import { nextProductionStatuses } from "./production-transitions";

export type StatusAction = { status: string; label: string; danger?: boolean; confirmation?: string };
export type OperationState = { status?: "success" | "error"; message?: string };
export const orderLabels: Record<OrderStatus, string> = { PENDING: "Pendiente", CONFIRMED: "Confirmado", IN_PRODUCTION: "En producción", READY: "Listo", COMPLETED: "Entregado", CANCELLED: "Cancelado" };
export const productionLabels: Record<ProductionStatus, string> = { QUEUED: "En cola", PRINTING: "Imprimiendo", PAUSED: "Pausado", COMPLETED: "Completado", FAILED: "Fallido", CANCELLED: "Cancelado" };
export const closedOrderStatuses = ["COMPLETED", "CANCELLED"];
export const closedProductionStatuses = ["COMPLETED", "FAILED", "CANCELLED"];

type OrderProgress = { status: OrderStatus; items: { quantity: number; productionJobs: { status: ProductionStatus; quantity: number }[] }[] };

export function orderStatusActions(order: OrderProgress): StatusAction[] {
  if (closedOrderStatuses.includes(order.status)) return [];
  const jobs = order.items.flatMap(item => item.productionJobs);
  const actions: StatusAction[] = [];
  if (order.status === "PENDING" && !jobs.length) actions.push({ status: "CONFIRMED", label: "Confirmar pedido" });
  const produced = order.items.length > 0 && order.items.every(item => item.productionJobs.filter(job => job.status === "COMPLETED").reduce((sum, job) => sum + job.quantity, 0) >= item.quantity);
  if (produced && order.status !== "READY") actions.push({ status: "READY", label: "Marcar listo" });
  if (produced && order.status === "READY") actions.push({ status: "COMPLETED", label: "Registrar entrega", confirmation: "Confirma que el cliente recibió el pedido. Un pedido entregado no puede reabrirse." });
  if (!jobs.some(job => ["QUEUED", "PRINTING", "PAUSED"].includes(job.status))) actions.push({ status: "CANCELLED", label: "Cancelar pedido", danger: true, confirmation: "El pedido quedará cancelado y no podrá reabrirse. Esta acción no registra devoluciones de pagos ni de materiales." });
  return actions;
}

export function productionStatusActions(status: ProductionStatus, orderStatus: OrderStatus): StatusAction[] {
  if (closedOrderStatuses.includes(orderStatus)) return [];
  const actions: Record<ProductionStatus, StatusAction> = {
    QUEUED: { status: "QUEUED", label: "Poner en cola" },
    PRINTING: { status: "PRINTING", label: status === "PAUSED" ? "Reanudar impresión" : "Iniciar impresión" },
    PAUSED: { status: "PAUSED", label: "Pausar" },
    COMPLETED: { status: "COMPLETED", label: "Completar", confirmation: "Se descontarán del inventario los materiales de estas unidades. El trabajo no podrá reabrirse. ¿Confirmas que la producción terminó?" },
    FAILED: { status: "FAILED", label: "Registrar fallo", danger: true, confirmation: "El trabajo quedará como fallido y no podrá reabrirse. Podrás programar un nuevo trabajo para las unidades pendientes." },
    CANCELLED: { status: "CANCELLED", label: "Cancelar trabajo", danger: true, confirmation: "El trabajo quedará cancelado y no podrá reabrirse. Las unidades quedarán disponibles para programarse de nuevo." },
  };
  return nextProductionStatuses(status).map(next => actions[next]);
}
