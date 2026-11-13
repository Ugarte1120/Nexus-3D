"use client";

import { useActionState, useState, type ReactNode } from "react";
import { submitQuoteRequest, type QuoteRequestFormState } from "./actions";
import type { RequestItemInput } from "@/domain/quotes/request-items";
import { RequestConfirmation } from "./_components/request-confirmation";

const initialState: QuoteRequestFormState = {};
const field = "mt-2 min-h-12 w-full rounded-xl border border-line bg-surface px-3.5 py-2 text-base outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-100";

type Props = { productId?: string; productName?: string; items?: RequestItemInput[]; children?: ReactNode; onSuccess?: (result: QuoteRequestFormState, phone: string, message: string) => void };

export function QuoteRequestForm({ productId, productName, items, children, onSuccess }: Props) {
  const [state, formAction, pending] = useActionState(async (previous: QuoteRequestFormState, data: FormData) => {
    let result: QuoteRequestFormState;
    try { result = await submitQuoteRequest(previous, data); }
    catch { return { status: "error" as const, message: "No pudimos enviar la solicitud. Tus datos siguen aquí; inténtalo nuevamente." }; }
    if (result.status === "success") onSuccess?.(result, String(data.get("phone") ?? ""), String(data.get("message") ?? ""));
    return result;
  }, initialState);
  const [values, setValues] = useState({ name: "", email: "", phone: "", quantity: "1", message: "" });
  function update(name: keyof typeof values, value: string) { setValues(current => ({ ...current, [name]: value })); }
  if (state.status === "success") return <RequestConfirmation requestId={state.requestId} phone={values.phone} items={[{ name: productName ?? "Producto solicitado", quantity: Number(values.quantity), message: values.message }]} />;
  return <form action={formAction} onInvalidCapture={event => { const details = (event.target as HTMLElement).closest("details"); if (details) details.open = true; }}><fieldset disabled={pending} className="min-w-0 space-y-4">{items ? <input type="hidden" name="items" value={JSON.stringify(items)} /> : <input type="hidden" name="productId" value={productId}/>}<div className="absolute -left-[9999px]" aria-hidden="true"><label>Sitio web<input name="website" tabIndex={-1} autoComplete="off"/></label></div>
    {children}
    <div><h2 className="text-xl font-semibold">{items ? "Tus datos de contacto" : "Cuéntanos qué necesitas"}</h2><p className="mt-2 text-sm leading-6 text-muted">{productName ? `${productName}. ` : ""}Te contactaremos para confirmar los detalles y el precio.</p></div>
    <label className="block text-sm font-semibold">Nombre completo<input name="name" autoComplete="name" required maxLength={140} value={values.name} onChange={event => update("name", event.target.value)} className={field}/></label>
    <label className="block text-sm font-semibold">Teléfono (obligatorio)<input name="phone" type="tel" autoComplete="tel" required maxLength={40} value={values.phone} onChange={event => update("phone", event.target.value)} className={field}/></label>
    {!items && <label className="block text-sm font-semibold">Cantidad<input name="quantity" type="number" inputMode="numeric" min="1" max="1000000" step="1" value={values.quantity} onChange={event => update("quantity", event.target.value)} required className={field}/></label>}
    <label className="block text-sm font-semibold">{items ? "Comentarios generales (opcional)" : "Personalización o comentarios (opcional)"}<textarea name="message" placeholder={items ? undefined : "Aquí agrega si deseas alguna caracteristica especial, algun nombre o algun logotipo"} maxLength={2000} rows={3} value={values.message} onChange={event => update("message", event.target.value)} className={field}/></label>
    <details className="rounded-xl border border-line px-3"><summary className="flex min-h-12 cursor-pointer items-center text-sm font-semibold text-muted">Agregar correo electrónico (opcional)</summary><label className="mb-3 block text-sm font-semibold">Correo electrónico (opcional)<input name="email" type="email" autoComplete="email" maxLength={200} value={values.email} onChange={event => update("email", event.target.value)} className={field}/></label></details>
    <p className="text-xs leading-5 text-muted">El teléfono es obligatorio para poder contactarte. El correo es opcional.</p>
    <div aria-live="polite">{state.message?<p role="alert" className="rounded-xl bg-danger-soft px-4 py-3 text-sm font-medium text-danger-text">{state.message}</p>:null}</div>
    <button disabled={pending} className="min-h-12 w-full rounded-xl bg-brand-950 px-5 py-3 text-sm font-bold text-white disabled:opacity-50">{pending?"Enviando…":items ? "Enviar solicitud de cotización" : "Solicitar cotización"}</button>
    </fieldset>
  </form>;
}
