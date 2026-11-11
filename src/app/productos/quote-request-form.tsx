"use client";

import { useActionState, useState } from "react";
import { submitQuoteRequest, type QuoteRequestFormState } from "./actions";

const initialState: QuoteRequestFormState = {};
const field = "mt-2 h-11 w-full rounded-xl border border-line bg-surface px-3.5 text-sm outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-100";

export function QuoteRequestForm({ productId, productName }: { productId: string; productName: string }) {
  const [state, formAction, pending] = useActionState(submitQuoteRequest, initialState);
  const [values, setValues] = useState({ name: "", email: "", phone: "", quantity: "1", message: "" });
  function update(name: keyof typeof values, value: string) { setValues(current => ({ ...current, [name]: value })); }
  return <form action={formAction} className="space-y-4"><input type="hidden" name="productId" value={productId}/><div className="absolute -left-[9999px]" aria-hidden="true"><label>Sitio web<input name="website" tabIndex={-1} autoComplete="off"/></label></div>
    <div><p className="section-kicker">Solicitar cotización</p><h2 className="mt-2 text-2xl font-semibold">Cuéntanos qué necesitas</h2><p className="mt-2 text-sm leading-6 text-muted">Producto: {productName}. Confirmaremos personalización, disponibilidad y precio final.</p></div>
    <label className="block text-sm font-semibold">Nombre completo<input name="name" autoComplete="name" required maxLength={140} value={values.name} onChange={event => update("name", event.target.value)} className={field}/></label>
    <div className="grid gap-4 sm:grid-cols-2"><label className="block text-sm font-semibold">Correo electrónico (opcional)<input name="email" type="email" autoComplete="email" maxLength={200} value={values.email} onChange={event => update("email", event.target.value)} className={field}/></label><label className="block text-sm font-semibold">Teléfono (obligatorio)<input name="phone" type="tel" autoComplete="tel" required maxLength={40} value={values.phone} onChange={event => update("phone", event.target.value)} className={field}/></label></div>
    <label className="block text-sm font-semibold">Cantidad<input name="quantity" type="number" inputMode="numeric" min="1" step="1" value={values.quantity} onChange={event => update("quantity", event.target.value)} required className={field}/></label>
    <label className="block text-sm font-semibold">Personalización o comentarios<textarea name="message" maxLength={2000} value={values.message} onChange={event => update("message", event.target.value)} className={`${field} min-h-28 py-3`}/></label>
    <p className="text-xs leading-5 text-muted">El teléfono es obligatorio para poder contactarte. El correo es opcional.</p>
    <div aria-live="polite">{state.message?<p role={state.status === "error" ? "alert" : "status"} className={`rounded-xl px-4 py-3 text-sm font-medium ${state.status==="success"?"bg-emerald-50 text-emerald-700":"bg-red-50 text-red-700"}`}>{state.message}</p>:null}</div>
    <button disabled={pending||state.status==="success"} className="w-full rounded-xl bg-brand-950 px-5 py-3 text-sm font-bold text-white disabled:opacity-50">{pending?"Enviando…":state.status==="success"?"Solicitud enviada":"Solicitar cotización"}</button>
  </form>;
}
