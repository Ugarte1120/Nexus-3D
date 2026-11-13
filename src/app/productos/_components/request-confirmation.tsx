"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { CheckCircle2 } from "lucide-react";

export type SubmittedItem = { name: string; quantity: number; message?: string | null };

export function RequestConfirmation({ requestId, phone, items, message, idea = false, referenceCount = 0, children }: {
  requestId?: string; phone: string; items: SubmittedItem[]; message?: string; idea?: boolean; referenceCount?: number; children?: ReactNode;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus(); }, []);
  return <section className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
    <CheckCircle2 aria-hidden="true" className="size-10 text-brand-700" />
    <h2 ref={heading} tabIndex={-1} className="mt-3 text-xl font-semibold outline-none">{idea ? "¡Recibimos tu idea!" : "Solicitud enviada"}</h2>
    <p role="status" className="mt-2 text-sm leading-6 text-muted">{requestId ? "Tu solicitud quedó registrada. No necesitas enviarla de nuevo." : "Recibimos tu solicitud."}</p>
    {requestId && <p className="mt-3 text-sm">Referencia de solicitud: <span className="break-all font-mono font-semibold">{requestId}</span><span className="mt-1 block text-xs text-muted">Guárdala para identificar tu solicitud cuando nos contactes. No es un enlace de seguimiento.</span></p>}
    <h3 className="mt-5 font-semibold">Resumen enviado</h3>
    <ul className="mt-2 space-y-3">{items.map((item, index) => <li key={index} className="break-words rounded-xl bg-canvas p-3 text-sm"><p className="font-semibold">{item.name} · Cantidad: {item.quantity}</p>{item.message && <p className="mt-1 whitespace-pre-wrap text-muted">{item.message}</p>}</li>)}</ul>
    {message && <p className="mt-3 whitespace-pre-wrap break-words text-sm text-muted">Comentarios: {message}</p>}
    {idea && <p className="mt-3 text-sm text-muted">Referencias enviadas: {referenceCount}</p>}
    <h3 className="mt-5 font-semibold">¿Qué sigue?</h3>
    <p className="mt-2 break-words text-sm leading-6 text-muted">Te contactaremos al teléfono {phone} para {idea ? "revisar tu idea y las referencias, y preparar la cotización" : "confirmar disponibilidad, personalización y precio final"}.</p>
    <p className="mt-2 text-sm leading-6 text-muted">Esta solicitud no confirma un pedido ni requiere un pago. Primero revisaremos los detalles contigo.</p>
    {children}
  </section>;
}
