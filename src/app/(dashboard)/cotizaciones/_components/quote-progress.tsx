import { Check } from "lucide-react";
import type { QuoteStatus } from "@/domain/quotes/workflow";

type ProgressQuote = { status: QuoteStatus; issued: boolean; orderId: string | null; supersededAt: string | null; familyHasOrder: boolean };

export function quoteProgress(quote: ProgressQuote) {
  const closed = quote.status === "REJECTED" || quote.status === "EXPIRED";
  const stopped = Boolean(quote.supersededAt || quote.familyHasOrder || closed);
  const current = quote.orderId ? 4 : stopped ? -1 : quote.status === "ACCEPTED" ? 3 : quote.status === "SENT" ? 2 : quote.issued ? 1 : 0;
  const completed = [quote.issued || quote.status !== "DRAFT" || Boolean(quote.orderId), quote.issued, quote.status !== "DRAFT" || Boolean(quote.orderId), quote.status === "ACCEPTED" || Boolean(quote.orderId), Boolean(quote.orderId)];
  const steps = ["Borrador", "PDF emitido", "Enviada", "Aceptada", "Pedido"].map((label, index) => ({ label, state: index === current ? "current" : completed[index] ? "complete" : index === 1 && quote.status !== "DRAFT" ? "unrecorded" : "pending" }));
  const next = quote.supersededAt ? { title: "Consultar la versión vigente", description: "Esta versión fue reemplazada. Conserva su historial y su PDF, pero ya no puede aceptarse ni generar pedidos." }
    : quote.orderId ? { title: "Continuar con el pedido", description: "El pedido ya fue creado. Abre su detalle para revisar producción, pagos y entrega." }
    : quote.familyHasOrder ? { title: "Proceso comercial cerrado", description: "Otra versión de esta cotización ya tiene un pedido. No se pueden generar pedidos ni versiones adicionales." }
    : closed ? { title: quote.status === "REJECTED" ? "Cotización rechazada" : "Cotización vencida", description: "El flujo comercial está cerrado. Puedes consultar el documento y el historial o agregar notas internas." }
    : quote.status === "ACCEPTED" ? { title: "Crear pedido", description: "La aceptación del cliente ya está registrada. Crea el pedido con los productos y precios acordados." }
    : quote.status === "SENT" ? { title: "Registrar la respuesta del cliente", description: "Registra la aceptación solo cuando el cliente haya confirmado los productos, precios y condiciones. También puedes registrar el rechazo o el vencimiento." }
    : quote.issued ? { title: "Compartir y confirmar el envío", description: "Comparte el PDF con el cliente. Después usa «Marcar como enviada»: descargar el PDF o abrir WhatsApp no confirma el envío." }
    : { title: "Generar PDF definitivo", description: "Revisa productos, precios y comentarios. Al emitir el PDF se conservará esta propuesta; los cambios posteriores requieren una nueva versión." };
  return { steps, next };
}

export function QuoteProgress({ quote }: { quote: ProgressQuote }) {
  const { steps, next } = quoteProgress(quote);
  const states: Record<string, string> = { current: "Etapa actual", complete: "Completada", pending: "Pendiente", unrecorded: "Sin PDF original archivado" };
  return <section aria-label="Avance de la cotización" className="surface-card p-4 xl:col-span-2">
    <ol className="grid grid-cols-5 gap-1 sm:gap-3">{steps.map((step, index) => <li key={step.label} aria-current={step.state === "current" ? "step" : undefined} className={`flex min-w-0 flex-col items-center gap-2 rounded-xl px-1 py-2 text-center ${step.state === "current" ? "bg-brand-50 font-semibold text-brand-800 ring-1 ring-brand-300" : "text-muted"}`}>
      <span aria-hidden="true" className={`grid size-7 place-items-center rounded-full text-xs font-semibold ${step.state === "current" ? "bg-brand-950 text-white" : step.state === "complete" ? "bg-emerald-50 text-emerald-700" : "border border-line"}`}>{step.state === "complete" ? <Check className="size-4" /> : index + 1}</span>
      <span className="text-[11px] leading-4 sm:text-xs">{step.label}</span><span className="sr-only">{states[step.state]}</span>
    </li>)}</ol>
    <p className="mt-3 text-xs leading-5 text-muted">{next.title}{steps.some(step => step.state === "unrecorded") ? " · Cotización anterior al archivo de PDFs: la emisión original no está registrada." : ""}</p>
  </section>;
}
