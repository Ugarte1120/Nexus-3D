"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Plus, X } from "lucide-react";
import { FormField } from "../../_components/form-field";
import { ActionForm, quoteInput } from "./action-form";
import { useDialogViewport } from "./use-dialog-viewport";

export function NewQuote({ customers, products }: {
  customers: { id: string; name: string }[]; products: { id: string; name: string }[];
}) {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useDialogViewport(dialog);
  useEffect(() => {
    if (!open) return;
    const element = dialog.current;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    element?.showModal();
    return () => { document.body.style.overflow = previous; element?.close(); };
  }, [open]);
  const [customerId, setCustomerId] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [productId, setProductId] = useState(products[0]?.id ?? "");
  const [quantity, setQuantity] = useState("1");
  return <><button type="button" onClick={() => setOpen(true)} aria-haspopup="dialog" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-brand-950 px-5 text-sm font-bold text-white"><Plus size={18} />Nueva cotización</button>
    <dialog ref={dialog} aria-labelledby={titleId} className="quote-dialog m-auto w-[calc(100%-1rem)] max-w-xl overflow-hidden rounded-2xl border border-line bg-surface p-0 text-ink backdrop:bg-black/60" onCancel={event => { event.preventDefault(); if (!pending) setOpen(false); }}>
    <div className="quote-dialog-layout"><header className="flex shrink-0 items-center justify-between gap-3 border-b border-line px-5 py-3"><div><p className="section-kicker">Nueva propuesta</p><h2 id={titleId} className="text-lg font-semibold">Crear cotización</h2></div><button type="button" aria-label="Cerrar nueva cotización" disabled={pending} onClick={() => setOpen(false)} className="grid size-11 shrink-0 place-items-center rounded-xl border border-line disabled:opacity-50"><X size={20} /></button></header><div className="min-h-0 overflow-y-auto overscroll-contain p-5">
    <ActionForm intent="create" values={{}} label="Crear borrador" disabled={!products.length} onPendingChange={setPending}>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Cliente" className="sm:col-span-2"><select name="customerId" value={customerId} onChange={event => setCustomerId(event.target.value)} className={quoteInput}><option value="">Nuevo prospecto (sin registrarlo todavía)</option>{customers.map(customer => <option key={customer.id} value={customer.id}>{customer.name}</option>)}</select></FormField>
        {!customerId && <><FormField label="Nombre del prospecto" className="sm:col-span-2"><input name="contactName" value={name} onChange={e => setName(e.target.value)} required maxLength={140} className={quoteInput} /></FormField><FormField label="Correo"><input name="contactEmail" value={email} onChange={e => setEmail(e.target.value)} type="email" maxLength={200} className={quoteInput} /></FormField><FormField label="Teléfono con código de país"><input name="contactPhone" value={phone} onChange={e => setPhone(e.target.value)} type="tel" maxLength={40} className={quoteInput} /></FormField></>}
        <FormField label="Producto"><select name="productId" value={productId} onChange={e => setProductId(e.target.value)} required className={quoteInput}>{products.map(product => <option key={product.id} value={product.id}>{product.name}</option>)}</select></FormField>
        <FormField label="Cantidad"><input name="quantity" type="number" inputMode="numeric" min="1" max="1000000" step="1" required value={quantity} onChange={e => setQuantity(e.target.value)} className={quoteInput} /></FormField>
      </div><p className="text-xs leading-5 text-muted">Después podrás ajustar precios y condiciones. Para un prospecto, agrega al menos un correo o teléfono.</p>
    </ActionForm>{!products.length && <p className="mt-3 text-sm text-muted">Primero registra un producto activo en el catálogo.</p>}
  </div></div></dialog></>;
}
