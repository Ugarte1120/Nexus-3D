"use client";

import Link from "next/link";
import { useActionState, useEffect, useState } from "react";
import { Check, Clock3, LockKeyhole, Save } from "lucide-react";
import { FormField } from "../../_components/form-field";
import { formatMoney, shortId } from "@/domain/operations/format";
import { quoteLabels, quoteTotal, type QuoteStatus } from "@/domain/quotes/workflow";
import { submitQuoteAction, type QuoteFormState } from "../actions";
import { ActionForm, primaryButton, quoteInput } from "./action-form";
import { PdfActions } from "./pdf-actions";
import { WhatsAppActions } from "./whatsapp-actions";
import { useUnsavedChanges } from "./use-unsaved-changes";

export type QuoteEditorData = {
  id: string; status: QuoteStatus; revision: number; updatedAt: string; currency: string;
  contactName: string; contactEmail: string; contactPhone: string; validUntil: string;
  notes: string; internalNotes: string; deliveryTerms: string; paymentTerms: string;
  customerId: string | null; customerName: string | null; orderId: string | null; issued: boolean;
  items: { id: string; description: string; quantity: number; unitPrice: string; imageUrl: string | null }[];
};

export function QuoteWorkspace({ quote, customers }: { quote: QuoteEditorData; customers: { id: string; name: string; email: string | null; phone: string | null }[] }) {
  const [values, setValues] = useState(quote);
  const [dirty, setDirty] = useState(false);
  const [notesDirty, setNotesDirty] = useState(false);
  const [state, action, pending] = useActionState<QuoteFormState, FormData>(submitQuoteAction, {});
  const editable = quote.status === "DRAFT" && !quote.issued;
  const revision = state.revision ?? values.revision;
  const stale = editable && quote.revision !== revision;
  const total = quoteTotal(values.items);
  const confirmationSummary = { reference: `COT-${shortId(quote.id)}`, customer: quote.contactName, total: formatMoney(total, quote.currency), quantity: values.items.reduce((sum, item) => sum + item.quantity, 0) };

  useUnsavedChanges(dirty || notesDirty);

  function field(name: "contactName" | "contactEmail" | "contactPhone" | "validUntil" | "notes" | "deliveryTerms" | "paymentTerms") {
    return { name, value: values[name], onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => { setValues(current => ({ ...current, [name]: event.target.value })); setDirty(true); } };
  }
  function changeItem(id: string, key: "description" | "quantity" | "unitPrice", value: string) {
    setValues(current => ({ ...current, items: current.items.map(item => item.id === id ? { ...item, [key]: key === "quantity" ? Number(value) : value } : item) })); setDirty(true);
  }
  return <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
    <div className="min-w-0 space-y-6">
      <form action={action} className="space-y-6">
        <input type="hidden" name="intent" value="save" /><input type="hidden" name="quoteId" value={quote.id} /><input type="hidden" name="revision" value={revision} />
        {!editable && <p className="flex items-start gap-2 rounded-xl border border-line bg-surface p-4 text-sm text-muted"><LockKeyhole size={18} className="shrink-0" />La propuesta comercial está cerrada para conservar el documento emitido. Puedes seguir agregando notas internas.</p>}
        {stale && <p role="alert" className="rounded-xl bg-amber-50 p-4 text-sm text-amber-900">Esta cotización cambió en otra sesión. Recarga el detalle antes de continuar; tus cambios no se han sobrescrito.</p>}
        <fieldset disabled={!editable || pending} className="min-w-0 space-y-6">
          <section className="surface-card p-5 sm:p-6"><p className="section-kicker">Contacto</p><h3 className="section-title">Datos del cliente</h3>
            <p className="mt-2 text-sm text-muted">{quote.customerId ? `Cliente vinculado: ${quote.customerName}. No se sobrescribirán sus datos.` : "Prospecto: se buscará o creará al cliente cuando acepte esta propuesta."}</p>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <FormField label="Nombre" className="sm:col-span-2"><input {...field("contactName")} required maxLength={140} autoComplete="name" className={quoteInput} /></FormField>
              <FormField label="Correo"><input {...field("contactEmail")} type="email" maxLength={200} autoComplete="email" className={quoteInput} /></FormField>
              <FormField label="Teléfono con código de país"><input {...field("contactPhone")} type="tel" maxLength={40} autoComplete="tel" className={quoteInput} /></FormField>
            </div>
          </section>
          <section className="surface-card p-5 sm:p-6"><p className="section-kicker">Propuesta económica</p><h3 className="section-title">Productos cotizados</h3>
            <div className="mt-5 space-y-5">{values.items.map(item => <article key={item.id} className="rounded-2xl border border-line p-4">
              <input type="hidden" name="itemId" value={item.id} />
              <div className="mb-4 flex items-center gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {item.imageUrl ? <img src={item.imageUrl} alt={item.description} className="size-20 rounded-xl bg-white object-contain" /> : <div className="grid size-20 shrink-0 place-items-center rounded-xl bg-canvas text-center text-xs text-muted">Sin foto</div>}
                <p className="min-w-0 break-words font-semibold">{item.description}</p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField label="Descripción para el cliente" className="sm:col-span-2"><textarea name={`description-${item.id}`} value={item.description} onChange={e => changeItem(item.id, "description", e.target.value)} required maxLength={240} rows={2} className={quoteInput} /></FormField>
                <FormField label="Cantidad"><input name={`quantity-${item.id}`} type="number" inputMode="numeric" min="1" max="1000000" step="1" required value={item.quantity || ""} onChange={e => changeItem(item.id, "quantity", e.target.value)} className={quoteInput} /></FormField>
                <FormField label={`Precio unitario (${quote.currency})`}><input name={`price-${item.id}`} type="number" inputMode="decimal" min="0.01" step="0.01" max="9999999999.99" required value={item.unitPrice} onChange={e => changeItem(item.id, "unitPrice", e.target.value)} className={quoteInput} /></FormField>
              </div><p className="mt-4 text-right font-bold">Importe: {formatMoney(quoteTotal([item]), quote.currency)}</p>
            </article>)}</div>
          </section>
          <section className="surface-card p-5 sm:p-6"><p className="section-kicker">Información del PDF</p><h3 className="section-title">Condiciones y observaciones</h3><div className="mt-5 grid gap-4">
            <FormField label="Válida hasta (opcional)"><input {...field("validUntil")} type="date" className={quoteInput} /></FormField>
            <FormField label="Tiempo estimado de entrega"><textarea {...field("deliveryTerms")} maxLength={2000} rows={2} placeholder="Ej. 5 días hábiles a partir del anticipo" className={quoteInput} /></FormField>
            <FormField label="Condiciones de pago"><textarea {...field("paymentTerms")} maxLength={2000} rows={2} placeholder="Ej. anticipo y pago restante contra entrega" className={quoteInput} /></FormField>
            <FormField label="Observaciones visibles para el cliente"><textarea {...field("notes")} maxLength={3000} rows={4} placeholder="Acabado, personalización, alcance y aclaraciones de la propuesta" className={quoteInput} /></FormField>
          </div></section>
        </fieldset>
        {editable && <div className="sticky bottom-20 z-10 rounded-2xl border border-line bg-surface p-4 shadow-lg md:bottom-4"><div className="flex flex-wrap items-center justify-between gap-3"><p className="text-sm text-muted">{dirty ? "Cambios sin guardar" : "Propuesta guardada"}</p><button type="submit" disabled={pending || !dirty || stale} className={primaryButton}><Save size={17} className="mr-2" />{pending ? "Guardando…" : "Guardar propuesta"}</button></div></div>}
        <SaveFeedback state={state} onSuccess={() => setDirty(false)} />
      </form>
      <InternalNotes quote={quote} disabled={dirty} onDirtyChange={setNotesDirty} />
    </div>
    <aside className="space-y-5 xl:sticky xl:top-6">
      <section className="overflow-hidden rounded-2xl border border-line bg-surface"><div className="bg-brand-950 p-6 text-white"><p className="text-xs font-semibold uppercase tracking-widest text-white/70">Resumen de la propuesta</p><p className="mt-3 text-3xl font-bold">{formatMoney(total, quote.currency)}</p><p className="mt-2 text-sm text-white/70">{values.items.reduce((s, item) => s + item.quantity, 0)} unidades · {quote.currency}</p></div>
        <div className="space-y-5 p-5"><p className="flex items-center gap-2 text-sm font-semibold"><Clock3 size={17} />{quote.status === "DRAFT" && quote.issued ? "PDF listo · pendiente de envío" : quoteLabels[quote.status]}</p>
          <PdfActions quoteId={quote.id} disabled={dirty || pending || stale} issued={quote.issued} />
          {quote.issued && <WhatsAppActions quoteId={quote.id} phone={quote.contactPhone} disabled={dirty || pending || stale} closed={quote.status === "REJECTED" || quote.status === "EXPIRED"} />}
          {quote.status === "DRAFT" && (!quote.issued ? <ActionForm intent="issue" values={{ quoteId: quote.id, revision: String(quote.revision) }} label="Generar PDF definitivo" disabled={dirty || pending || stale} confirmationSummary={confirmationSummary} confirm="Revisa la propuesta antes de generar el documento que compartirás con el cliente." /> : <ActionForm intent="status" values={{ quoteId: quote.id, status: "SENT", revision: String(quote.revision) }} label="Marcar como enviada" disabled={dirty || pending} confirmationSummary={confirmationSummary} confirm="¿Confirmas que ya compartiste el PDF definitivo con el cliente?" />)}
          {quote.status === "SENT" && <div className="space-y-4">
            <ActionForm intent="status" values={{ quoteId: quote.id, status: "ACCEPTED", revision: String(quote.revision) }} label="El cliente aceptó" confirmationSummary={confirmationSummary} confirm="Continúa solo si el cliente ya confirmó que acepta los productos, precios y condiciones de esta cotización.">
              {!quote.customerId && <FormField label="Vinculación del cliente"><select name="customerId" defaultValue="" className={quoteInput}><option value="">Detectar automáticamente</option>{customers.map(customer => <option key={customer.id} value={customer.id}>{customer.name} · {customer.email || customer.phone}</option>)}</select><span className="mt-2 block text-xs font-normal text-muted">Elige uno solo si necesitas resolver una coincidencia ambigua.</span></FormField>}
            </ActionForm>
            <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-1"><ActionForm intent="status" values={{ quoteId: quote.id, status: "REJECTED" }} label="Rechazada" confirm="¿Confirmas que el cliente rechazó la propuesta?" secondary /><ActionForm intent="status" values={{ quoteId: quote.id, status: "EXPIRED" }} label="Marcar vencida" confirm="¿Quieres cerrar esta propuesta como vencida?" secondary /></div>
          </div>}
          {quote.status === "ACCEPTED" && (quote.orderId ? <Link href="/pedidos" className={`${primaryButton} w-full`}>Ver pedidos</Link> : <ActionForm intent="order" values={{ quoteId: quote.id }} label="Crear pedido" confirm="¿Crear el pedido con los productos y precios aceptados?" />)}
          {quote.status === "ACCEPTED" && <p className="flex items-start gap-2 text-xs leading-5 text-muted"><Check size={16} className="shrink-0" />Aceptada por el cliente. No es una aprobación interna.</p>}
          {!quote.issued && quote.status !== "DRAFT" && <p className="text-xs leading-5 text-muted">Cotización anterior a este flujo: no hay PDF original archivado. La vista previa se reconstruye como borrador con los datos disponibles.</p>}
        </div>
      </section>
    </aside>
  </div>;
}

function SaveFeedback({ state, onSuccess }: { state: QuoteFormState; onSuccess: () => void }) {
  useEffect(() => { if (state.status === "success") onSuccess(); /* Only clear on a new action result. */
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);
  return state.message ? <p role={state.status === "error" ? "alert" : "status"} className={`text-sm ${state.status === "error" ? "text-red-600" : "text-emerald-700"}`}>{state.message}</p> : null;
}

function InternalNotes({ quote, disabled, onDirtyChange }: { quote: QuoteEditorData; disabled: boolean; onDirtyChange: (dirty: boolean) => void }) {
  const [notes, setNotes] = useState(quote.internalNotes);
  const [baseline] = useState(quote.internalNotes);
  const [state, action, pending] = useActionState<QuoteFormState, FormData>(submitQuoteAction, {});
  const originalNotes = state.savedNotes ?? baseline;
  useEffect(() => { onDirtyChange(notes.trim() !== originalNotes); }, [notes, originalNotes, onDirtyChange]);
  return <section className="surface-card p-5 sm:p-6"><div className="flex items-center gap-2"><LockKeyhole size={18} /><h3 className="section-title">Notas internas</h3></div><p className="mb-4 mt-2 text-sm text-muted">Solo para el equipo. Nunca aparecen en el PDF.</p>
    <form action={action} className="space-y-3"><input type="hidden" name="intent" value="notes" /><input type="hidden" name="quoteId" value={quote.id} /><input type="hidden" name="originalNotes" value={originalNotes} />
      <fieldset disabled={disabled || pending} className="space-y-3"><FormField label="Comentarios del equipo"><textarea name="internalNotes" value={notes} onChange={event => setNotes(event.target.value)} maxLength={5000} rows={4} className={quoteInput} /></FormField><button type="submit" className="min-h-12 w-full rounded-xl border border-line px-4 py-3 text-sm font-semibold disabled:opacity-50">{pending ? "Guardando…" : "Guardar notas internas"}</button></fieldset>
      {state.message && <p role={state.status === "error" ? "alert" : "status"} className={`text-sm ${state.status === "error" ? "text-red-600" : "text-emerald-700"}`}>{state.message}</p>}
    </form>
  </section>;
}
