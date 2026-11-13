"use client";

import Link from "next/link";
import { useActionState, useEffect, useId, useRef, useState } from "react";
import { ArrowRight, Check, Clock3, LockKeyhole, MessageSquareText, Package, Save } from "lucide-react";
import { FormField } from "../../_components/form-field";
import { formatMoney, shortId } from "@/domain/operations/format";
import { QUOTE_VALIDITY_DAYS, quoteLabels, quoteTotal, type QuoteStatus } from "@/domain/quotes/workflow";
import { submitQuoteAction, type QuoteFormState } from "../actions";
import { ActionForm, primaryButton, quoteInput } from "./action-form";
import { PdfActions } from "./pdf-actions";
import { WhatsAppActions } from "./whatsapp-actions";
import { useUnsavedChanges } from "./use-unsaved-changes";
import { QuoteProgress, quoteProgress } from "./quote-progress";

export type QuoteEditorData = {
  id: string; status: QuoteStatus; revision: number; updatedAt: string; currency: string;
  contactName: string; contactEmail: string; contactPhone: string; validUntil: string;
  notes: string; internalNotes: string; deliveryTerms: string; paymentTerms: string;
  customerId: string | null; customerName: string | null; orderId: string | null; issued: boolean;
  versionNumber: number; adjustmentReason: string; previousVersionId: string | null; supersededAt: string | null; familyHasOrder: boolean; nextVersionId: string | null;
  items: { id: string; description: string; quantity: number; unitPrice: string; imageUrl: string | null }[];
};

export function QuoteWorkspace({ quote, customers }: { quote: QuoteEditorData; customers: { id: string; name: string; email: string | null; phone: string | null }[] }) {
  const [panel, setPanel] = useState("summary");
  const formId = useId();
  const [sectionTarget, setSectionTarget] = useState<{ id: string } | null>(null);
  useEffect(() => {
    if (!sectionTarget) return;
    const section = document.getElementById(sectionTarget.id);
    section?.focus({ preventScroll: true });
    section?.scrollIntoView({ block: "start", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  }, [sectionTarget]);
  function openSection(section: "products" | "comments") {
    setPanel("products");
    setSectionTarget({ id: `${formId}-${section}` });
  }
  const acceptanceFormId = useId();
  const customerHelpId = useId();
  const [acceptancePending, setAcceptancePending] = useState(false);
  const saveBar = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const viewport = window.visualViewport;
    const update = () => {
      const covered = window.innerHeight - (viewport?.height ?? window.innerHeight) - (viewport?.offsetTop ?? 0);
      if (covered > 120 && window.innerWidth < 1024) saveBar.current?.style.setProperty("--quote-save-bottom", `${covered + 12}px`);
      else saveBar.current?.style.removeProperty("--quote-save-bottom");
    };
    update();
    viewport?.addEventListener("resize", update);
    viewport?.addEventListener("scroll", update);
    return () => { viewport?.removeEventListener("resize", update); viewport?.removeEventListener("scroll", update); };
  }, []);
  const [values, setValues] = useState(quote);
  const [dirty, setDirty] = useState(false);
  const [notesDirty, setNotesDirty] = useState(false);
  const [validationError, setValidationError] = useState("");
  const [state, action, pending] = useActionState<QuoteFormState, FormData>(submitQuoteAction, {});
  const blocked = Boolean(quote.supersededAt || quote.familyHasOrder);
  const editable = quote.status === "DRAFT" && !quote.issued && !blocked;
  const revision = state.revision ?? values.revision;
  const stale = editable && quote.revision !== revision;
  const total = quoteTotal(values.items);
  const confirmationSummary = { reference: `COT-${shortId(quote.id)}`, customer: quote.contactName, total: formatMoney(total, quote.currency), quantity: values.items.reduce((sum, item) => sum + item.quantity, 0) };
  const { next } = quoteProgress(quote);
  const actionBlockReason = pending ? "Espera a que termine el guardado." : stale ? "La cotización cambió en otra sesión. Recarga el detalle antes de continuar." : dirty ? "Guarda los cambios de la propuesta antes de continuar." : undefined;
  const issueBlockReason = actionBlockReason || (quote.previousVersionId && !values.adjustmentReason.trim() ? "Completa y guarda el motivo del ajuste en «Productos» antes de emitir esta versión." : undefined);
  const sharing = quote.issued && !quote.supersededAt && (!quote.familyHasOrder || quote.orderId) ? <WhatsAppActions quoteId={quote.id} phone={quote.contactPhone} disabled={dirty || pending || stale} disabledReason={actionBlockReason} closed={quote.status === "REJECTED" || quote.status === "EXPIRED"} /> : null;

  useUnsavedChanges(dirty || notesDirty);

  function field(name: "contactName" | "contactEmail" | "contactPhone" | "notes" | "deliveryTerms" | "paymentTerms" | "adjustmentReason") {
    return { name, value: values[name], onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => { setValues(current => ({ ...current, [name]: event.target.value })); setDirty(true); setValidationError(""); } };
  }
  function changeItem(id: string, key: "description" | "quantity" | "unitPrice", value: string) {
    setValues(current => ({ ...current, items: current.items.map(item => item.id === id ? { ...item, [key]: key === "quantity" ? Number(value) : value } : item) })); setDirty(true); setValidationError("");
  }
  return <div className="quote-workspace grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_340px] xl:gap-6">
    <QuoteProgress quote={quote} />
    <nav aria-label="Secciones de la cotización" className="sticky top-20 z-20 grid grid-cols-3 gap-1 rounded-2xl border border-line bg-surface p-1 shadow-sm lg:top-2 xl:hidden">
      {[["summary", "Resumen"], ["products", "Productos"], ["details", "Detalles"]].map(([value, label]) => <button key={value} type="button" aria-pressed={panel === value} aria-controls={`${formId}-${value}`} onClick={() => setPanel(value)} className={`min-h-12 rounded-xl px-2 text-sm font-semibold ${panel === value ? "bg-brand-950 text-white" : "text-muted"}`}>{label}</button>)}
    </nav>
    <div className={`min-w-0 space-y-4 xl:col-start-1 xl:row-start-2 xl:space-y-6 ${panel === "summary" ? "max-xl:hidden" : ""}`}>
      <form id={formId} action={action} className="space-y-4 xl:space-y-6" onInvalidCapture={event => {
        event.preventDefault();
        const target = event.target as HTMLElement;
        // Native validation visits every invalid control; reveal only the first.
        const first = event.currentTarget.querySelector(":invalid:not(fieldset)");
        if (first !== target) return;
        setValidationError((target as HTMLInputElement).validationMessage);
        const section = target.closest<HTMLElement>("[data-quote-panel]");
        if (section) setPanel(section.dataset.quotePanel!);
        requestAnimationFrame(() => { target.focus(); target.scrollIntoView({ block: "center", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" }); });
      }}>
        <input type="hidden" name="intent" value="save" /><input type="hidden" name="quoteId" value={quote.id} /><input type="hidden" name="revision" value={revision} />
        {!editable && <p className="flex items-start gap-2 rounded-xl border border-line bg-surface p-4 text-sm text-muted"><LockKeyhole size={18} className="shrink-0" />{quote.supersededAt ? "Esta versión fue reemplazada y no puede aceptarse ni generar pedidos." : quote.familyHasOrder ? "Esta cotización ya tiene un pedido. Las versiones comerciales están cerradas." : "El PDF emitido se conserva. Usa Recotizar para preparar una nueva versión con otros precios o comentarios."} Puedes seguir agregando notas internas.</p>}
        {stale && <p role="alert" className="rounded-xl bg-amber-50 p-4 text-sm text-amber-900">Esta cotización cambió en otra sesión. Recarga el detalle antes de continuar; tus cambios no se han sobrescrito.</p>}
        <fieldset disabled={!editable || pending} className="min-w-0 space-y-6">
          <section id={`${formId}-details`} data-quote-panel="details" className={`surface-card p-4 sm:p-6 ${panel !== "details" ? "max-xl:hidden" : ""}`}><p className="section-kicker">Contacto</p><h3 className="section-title">Datos del cliente</h3>
            <p className="mt-2 text-sm text-muted">{quote.customerId ? `Cliente vinculado: ${quote.customerName}. No se sobrescribirán sus datos.` : "Prospecto: se buscará o creará al cliente cuando acepte esta propuesta."}</p>
            {!editable ? <dl className="mt-4 grid gap-3 text-sm"><ReadOnly label="Nombre" value={values.contactName} /><ReadOnly label="Correo" value={values.contactEmail} /><ReadOnly label="Teléfono" value={values.contactPhone} /></dl> : <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <FormField label="Nombre" className="sm:col-span-2"><input {...field("contactName")} required maxLength={140} autoComplete="name" className={quoteInput} /></FormField>
              <FormField label="Correo"><input {...field("contactEmail")} type="email" maxLength={200} autoComplete="email" className={quoteInput} /></FormField>
              <FormField label="Teléfono con código de país"><input {...field("contactPhone")} type="tel" maxLength={40} autoComplete="tel" className={quoteInput} /></FormField>
            </div>}
          </section>
          <section id={`${formId}-products`} tabIndex={-1} data-quote-panel="products" className={`surface-card scroll-mt-40 p-4 focus-visible:outline-2 focus-visible:outline-brand-500 sm:p-6 xl:scroll-mt-6 ${panel !== "products" ? "max-xl:hidden" : ""}`}><p className="section-kicker">Propuesta económica</p><h3 className="section-title">Productos cotizados</h3>
            <p className="mt-2 text-sm text-muted">{editable ? "Ajusta la descripción, cantidad y precio de cada producto." : "Productos y precios del documento emitido."}</p>
            <div className="mt-4 space-y-3">{values.items.map(item => <article key={item.id} className="rounded-2xl border border-line p-3 sm:p-4">
              <div className="flex min-h-14 items-center gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {item.imageUrl ? <img src={item.imageUrl} alt="" className="size-12 shrink-0 rounded-xl bg-white object-contain" /> : <div className="grid size-12 shrink-0 place-items-center rounded-xl bg-canvas text-center text-xs text-muted">Sin foto</div>}
                <div className="min-w-0 flex-1"><p className="whitespace-pre-wrap break-words text-sm font-semibold">{item.description}</p><p className="mt-1 text-xs text-muted">{item.quantity} × {formatMoney(Number(item.unitPrice), quote.currency)}</p></div>
                <span className="max-w-[45%] break-words text-right text-sm font-bold">{formatMoney(quoteTotal([item]), quote.currency)}</span>
              </div>
              <input type="hidden" name="itemId" value={item.id} />
              {editable ? <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <FormField label="Descripción para el cliente" className="sm:col-span-2"><textarea name={`description-${item.id}`} value={item.description} onChange={e => changeItem(item.id, "description", e.target.value)} required maxLength={240} rows={2} className={quoteInput} /></FormField>
                <FormField label="Cantidad"><input name={`quantity-${item.id}`} type="number" inputMode="numeric" min="1" max="1000000" step="1" required value={item.quantity || ""} onChange={e => changeItem(item.id, "quantity", e.target.value)} className={quoteInput} /></FormField>
                <FormField label={`Precio unitario (${quote.currency})`}><input name={`price-${item.id}`} type="number" inputMode="decimal" min="0.01" step="0.01" max="9999999999.99" required value={item.unitPrice} onChange={e => changeItem(item.id, "unitPrice", e.target.value)} className={quoteInput} /></FormField>
              </div> : null}
            </article>)}</div>
          </section>
          <section id={`${formId}-comments`} tabIndex={-1} data-quote-panel="products" className={`scroll-mt-40 rounded-2xl border-2 border-brand-300 bg-brand-50 p-4 focus-visible:outline-2 focus-visible:outline-brand-500 sm:p-6 xl:scroll-mt-6 ${panel !== "products" ? "max-xl:hidden" : ""}`}>
            <div className="flex items-start gap-3"><MessageSquareText size={24} className="mt-1 shrink-0 text-brand-700" /><div><h3 className="section-title">Comentarios para el cliente</h3><p className="mt-2 inline-flex rounded-full bg-brand-100 px-3 py-1 text-xs font-semibold text-brand-800">Se incluye en el PDF</p></div></div>
            <p id={`${formId}-comments-help`} className="mt-3 text-sm text-muted">Explica los acabados, personalizaciones y alcances de la propuesta. El cliente podrá leer estos comentarios; no son notas internas.</p>
            {editable ? <div className="mt-4 space-y-4">{quote.previousVersionId && <FormField label="Motivo del ajuste (visible para el cliente)"><textarea {...field("adjustmentReason")} required maxLength={3000} rows={3} placeholder="Ej. Ajuste acordado por el acabado especial y la personalización solicitada" className={quoteInput} /></FormField>}<FormField label="Escribe aquí los comentarios para el cliente"><textarea {...field("notes")} aria-describedby={`${formId}-comments-help`} maxLength={3000} rows={6} placeholder="Ej. Incluye acabado mate y nombre personalizado. No incluye instalación." className={`${quoteInput} min-h-40 resize-y border-brand-300 focus-visible:outline-2 focus-visible:outline-brand-500`} /></FormField><p className="text-right text-xs text-muted">{values.notes.length} / 3000 caracteres</p></div> : <dl className="mt-4 space-y-4">{quote.previousVersionId && <ReadOnly label="Motivo del ajuste" value={values.adjustmentReason} />}<ReadOnly label="Comentarios para el cliente" value={values.notes} /></dl>}
          </section>
          <section data-quote-panel="details" className={`surface-card p-4 sm:p-6 ${panel !== "details" ? "max-xl:hidden" : ""}`}><p className="section-kicker">Información del PDF</p><h3 className="section-title">Condiciones de la propuesta</h3>{!editable ? <dl className="mt-4 grid gap-4 text-sm"><ReadOnly label="Válida hasta" value={quote.validUntil} /><ReadOnly label="Entrega" value={values.deliveryTerms} /><ReadOnly label="Pago" value={values.paymentTerms} /></dl> : <div className="mt-5 grid gap-4">
            <p className="rounded-xl border border-line bg-canvas p-3 text-sm leading-6 text-muted">Vigencia de {QUOTE_VALIDITY_DAYS} días a partir de la emisión del PDF definitivo. La fecha de vencimiento se asigna automáticamente al generarlo.</p>
            <FormField label="Tiempo estimado de entrega"><textarea {...field("deliveryTerms")} maxLength={2000} rows={2} placeholder="Ej. 5 días hábiles a partir del anticipo" className={quoteInput} /></FormField>
            <FormField label="Condiciones de pago"><textarea {...field("paymentTerms")} maxLength={2000} rows={2} placeholder="Ej. anticipo y pago restante contra entrega" className={quoteInput} /></FormField>
          </div>}</section>
        </fieldset>
      </form>
      <div className={panel !== "details" ? "max-xl:hidden" : ""}><InternalNotes quote={quote} disabled={dirty} onDirtyChange={setNotesDirty} /></div>
    </div>
    <aside id={`${formId}-summary`} className={`space-y-5 xl:sticky xl:top-6 xl:col-start-2 xl:row-start-2 ${panel !== "summary" ? "max-xl:hidden" : ""}`}>
      <section className="overflow-hidden rounded-2xl border border-line bg-surface"><div className="bg-brand-950 p-5 text-white sm:p-6"><p className="text-xs font-semibold uppercase tracking-widest text-white/70">Resumen de la propuesta</p><p className="mt-3 break-words text-xl font-semibold">{values.contactName}</p><p className="mt-2 text-3xl font-bold">{formatMoney(total, quote.currency)}</p><p className="mt-2 text-sm text-white/70">{values.items.reduce((s, item) => s + item.quantity, 0)} unidades · {quote.currency}</p></div>
        <div className="space-y-5 p-5"><p className="flex items-center gap-2 text-sm font-semibold"><Clock3 size={17} />{quote.status === "DRAFT" && quote.issued ? "PDF listo · pendiente de envío" : quoteLabels[quote.status]}</p>
          <section aria-label="Siguiente paso" className="space-y-3 rounded-xl border border-brand-300 bg-brand-50 p-4">
            <p className="section-kicker">Siguiente paso</p><h3 className="font-semibold text-brand-800">{next.title}</h3><p className="text-sm leading-6 text-muted">{next.description}</p>
            {quote.supersededAt && quote.nextVersionId && <Link href={`/cotizaciones/${quote.nextVersionId}`} className={`${primaryButton} w-full`}>Abrir siguiente versión</Link>}
            {!blocked && quote.status === "DRAFT" && quote.issued && sharing}
            {!blocked && quote.status === "DRAFT" && (!quote.issued ? <ActionForm intent="issue" values={{ quoteId: quote.id, revision: String(quote.revision) }} label="Generar PDF definitivo" disabled={dirty || pending || stale || Boolean(quote.previousVersionId && !values.adjustmentReason.trim())} disabledReason={issueBlockReason} confirmationSummary={confirmationSummary} confirm={quote.previousVersionId ? "La nueva versión reemplazará la propuesta anterior y requerirá una nueva aceptación. ¿Emitir el PDF?" : "Revisa la propuesta antes de generar el documento que compartirás con el cliente."} /> : <ActionForm intent="status" values={{ quoteId: quote.id, status: "SENT", revision: String(quote.revision) }} label="Marcar como enviada" disabled={dirty || pending} disabledReason={actionBlockReason} confirmationSummary={confirmationSummary} confirm="¿Confirmas que ya compartiste el PDF definitivo con el cliente?" />)}
            {!blocked && quote.status === "SENT" && <ActionForm formId={acceptanceFormId} intent="status" values={{ quoteId: quote.id, status: "ACCEPTED", revision: String(quote.revision) }} label="Aceptada por cliente" confirmationSummary={confirmationSummary} onPendingChange={setAcceptancePending} confirm="Continúa solo si el cliente ya confirmó que acepta los productos, precios y condiciones de esta cotización." />}
            {quote.orderId ? <Link href={`/pedidos/${quote.orderId}`} className={`${primaryButton} w-full`}>Abrir pedido asociado</Link> : !blocked && quote.status === "ACCEPTED" && <ActionForm intent="order" values={{ quoteId: quote.id }} label="Crear pedido" confirm="¿Crear el pedido con los productos y precios aceptados?" />}
          </section>
          <div className="grid gap-3">
            <button type="button" aria-controls={`${formId}-products`} onClick={() => openSection("products")} className="flex min-h-16 w-full items-center gap-3 rounded-xl border border-brand-300 bg-brand-50 p-3 text-left text-brand-800 transition hover:bg-brand-100 focus-visible:outline-2 focus-visible:outline-brand-500"><Package size={22} className="shrink-0" /><span className="min-w-0 flex-1"><span className="block text-sm font-semibold">{editable ? "Editar productos" : "Ver productos"}</span><span className="mt-1 block text-xs">{values.items.length} {values.items.length === 1 ? "producto cotizado" : "productos cotizados"}</span></span><ArrowRight size={18} className="shrink-0" /></button>
            <button type="button" aria-controls={`${formId}-comments`} onClick={() => openSection("comments")} className="flex min-h-16 w-full items-center gap-3 rounded-xl border border-brand-300 bg-brand-50 p-3 text-left text-brand-800 transition hover:bg-brand-100 focus-visible:outline-2 focus-visible:outline-brand-500"><MessageSquareText size={22} className="shrink-0" /><span className="min-w-0 flex-1"><span className="block text-sm font-semibold">{editable ? "Editar" : "Ver"} comentarios para el cliente</span><span className="mt-1 block text-xs">{values.notes.trim() ? "Comentarios incluidos en el PDF" : "Sin comentarios todavía"}</span></span><ArrowRight size={18} className="shrink-0" /></button>
          </div>
          <p className="text-sm font-semibold">Versión {quote.versionNumber}{quote.supersededAt ? " · Reemplazada" : ""}</p>
          {blocked && <p role="status" className="rounded-xl bg-brand-50 p-3 text-sm text-brand-800">{quote.supersededAt ? "Esta versión fue reemplazada. Consulta la siguiente versión; no puede aceptarse ni generar pedidos." : "Ya existe un pedido para esta cotización. No se permiten nuevas versiones."}</p>}
          {quote.nextVersionId && !quote.supersededAt && <Link href={`/cotizaciones/${quote.nextVersionId}`} className="inline-flex min-h-12 w-full items-center justify-center rounded-xl border border-line px-4 py-3 text-sm font-semibold">Abrir siguiente versión</Link>}
          {!blocked && !quote.nextVersionId && (quote.issued || quote.status === "SENT" || quote.status === "ACCEPTED") && (quote.status === "DRAFT" || quote.status === "SENT" || quote.status === "ACCEPTED") && <ActionForm intent="requote" values={{ quoteId: quote.id }} label="Recotizar" secondary disabled={dirty || notesDirty || pending} disabledReason={pending ? "Espera a que termine el guardado." : dirty ? "Guarda los cambios de la propuesta antes de recotizar." : notesDirty ? "Guarda las notas internas antes de recotizar." : undefined} confirm="Se creará un nuevo borrador. El PDF anterior se conserva y la nueva propuesta requerirá otra aceptación del cliente." />}
          {!(quote.status === "DRAFT" && quote.issued && !blocked) && sharing}
          {!blocked && quote.status === "SENT" && <div className="space-y-4">
            <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-1"><ActionForm intent="status" values={{ quoteId: quote.id, status: "REJECTED" }} label="Rechazada" confirm="¿Confirmas que el cliente rechazó la propuesta?" secondary tone="danger" /><ActionForm intent="status" values={{ quoteId: quote.id, status: "EXPIRED" }} label="Marcar vencida" confirm="¿Quieres cerrar esta propuesta como vencida?" secondary tone="blue" /></div>
          </div>}
          {quote.status === "ACCEPTED" && !quote.supersededAt && <p className="flex items-start gap-2 text-xs leading-5 text-muted"><Check size={16} className="shrink-0" />Aceptada por el cliente. No es una aprobación interna.</p>}
          <PdfActions quoteId={quote.id} disabled={dirty || pending || stale} disabledReason={actionBlockReason} issued={quote.issued} />
          {!quote.issued && quote.status !== "DRAFT" && !quote.previousVersionId && <p className="text-xs leading-5 text-muted">Cotización anterior a este flujo: no hay PDF original archivado. La vista previa se reconstruye como borrador con los datos disponibles.</p>}
          {!blocked && quote.status === "SENT" && !quote.customerId && <div className="space-y-2 border-t border-line pt-4">
            <FormField label="Cliente asociado"><select name="customerId" form={acceptanceFormId} defaultValue="" disabled={acceptancePending} aria-describedby={customerHelpId} className={quoteInput}><option value="">Detectar automáticamente</option>{customers.map(customer => <option key={customer.id} value={customer.id}>{customer.name} · {customer.email || customer.phone}</option>)}</select></FormField>
            <p id={customerHelpId} className="text-xs leading-5 text-muted">Se detectará automáticamente al aceptar. Selecciona uno solo si necesitas vincularlo manualmente.</p>
          </div>}
        </div>
      </section>
    </aside>
    <div className="xl:col-span-2"><SaveFeedback state={state} onSuccess={() => setDirty(false)} />{validationError && <p role="alert" className="text-sm text-red-600">{validationError}</p>}</div>
    {editable && <><div aria-hidden="true" className="h-20 lg:hidden" /><div ref={saveBar} className="quote-save-bar fixed inset-x-4 z-30 flex items-center justify-between gap-3 rounded-2xl border border-line bg-surface p-3 shadow-lg lg:sticky lg:inset-x-auto lg:bottom-4 xl:col-span-2"><div className="min-w-0"><p id={`${formId}-save-help`} className="text-xs text-muted" role="status">{pending ? "Espera a que termine el guardado." : stale ? "Recarga el detalle antes de guardar." : dirty ? "Cambios sin guardar" : "No hay cambios por guardar."}</p><p className="truncate text-lg font-bold">{formatMoney(total, quote.currency)}</p></div><button form={formId} type="submit" aria-describedby={`${formId}-save-help`} disabled={pending || !dirty || stale} className={primaryButton}><Save size={17} className="mr-2" />{pending ? "Guardando…" : "Guardar"}</button></div></>}
  </div>;
}

function ReadOnly({ label, value }: { label: string; value: string }) {
  return <div><dt className="text-xs text-muted">{label}</dt><dd className="mt-1 whitespace-pre-wrap break-words leading-6">{value || "Sin especificar"}</dd></div>;
}

function SaveFeedback({ state, onSuccess }: { state: QuoteFormState; onSuccess: () => void }) {
  useEffect(() => { if (state.status === "success") onSuccess(); /* Only clear on a new action result. */
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);
  return state.message ? <p role={state.status === "error" ? "alert" : "status"} className={`text-sm ${state.status === "error" ? "text-red-600" : "text-emerald-700"}`}>{state.message}</p> : null;
}

function InternalNotes({ quote, disabled, onDirtyChange }: { quote: QuoteEditorData; disabled: boolean; onDirtyChange: (dirty: boolean) => void }) {
  const helpId = useId();
  const [notes, setNotes] = useState(quote.internalNotes);
  const [baseline] = useState(quote.internalNotes);
  const [state, action, pending] = useActionState<QuoteFormState, FormData>(submitQuoteAction, {});
  const originalNotes = state.savedNotes ?? baseline;
  useEffect(() => { onDirtyChange(notes.trim() !== originalNotes); }, [notes, originalNotes, onDirtyChange]);
  return <section className="surface-card p-5 sm:p-6"><div className="flex items-center gap-2"><LockKeyhole size={18} /><h3 className="section-title">Notas internas</h3></div><p className="mb-4 mt-2 text-sm text-muted">Solo para el equipo. Nunca aparecen en el PDF.</p>
    <form action={action} className="space-y-3"><input type="hidden" name="intent" value="notes" /><input type="hidden" name="quoteId" value={quote.id} /><input type="hidden" name="originalNotes" value={originalNotes} />
      <fieldset disabled={disabled || pending} className="space-y-3"><FormField label="Comentarios del equipo"><textarea name="internalNotes" value={notes} onChange={event => setNotes(event.target.value)} maxLength={5000} rows={4} className={quoteInput} /></FormField><button type="submit" aria-describedby={disabled || pending ? helpId : undefined} className="min-h-12 w-full rounded-xl border border-line px-4 py-3 text-sm font-semibold disabled:opacity-50">{pending ? "Guardando…" : "Guardar notas internas"}</button></fieldset>
      {(disabled || pending) && <p id={helpId} className="text-xs leading-5 text-muted">{pending ? "Espera a que terminen de guardarse las notas." : "Guarda primero los cambios de la propuesta para poder guardar las notas internas."}</p>}
      {state.message && <p role={state.status === "error" ? "alert" : "status"} className={`text-sm ${state.status === "error" ? "text-red-600" : "text-emerald-700"}`}>{state.message}</p>}
    </form>
  </section>;
}
