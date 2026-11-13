"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Plus, Trash2, X } from "lucide-react";
import { MAX_REQUEST_ITEMS, MAX_REQUEST_QUANTITY } from "@/domain/quotes/request-items";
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
  const nextItemId = useRef(1);
  const [items, setItems] = useState([{ id: 0, productId: products[0]?.id ?? "", quantity: "1" }]);
  const availableProduct = products.find(product => !items.some(item => item.productId === product.id));
  function changeItem(id: number, key: "productId" | "quantity", value: string) {
    setItems(current => current.map(item => item.id === id ? { ...item, [key]: value } : item));
  }
  function addItem() {
    if (!availableProduct || items.length >= MAX_REQUEST_ITEMS) return;
    const item = { id: nextItemId.current++, productId: availableProduct.id, quantity: "1" };
    setItems(current => [...current, item]);
  }
  return <><button type="button" onClick={() => setOpen(true)} aria-haspopup="dialog" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-brand-950 px-5 text-sm font-bold text-white"><Plus size={18} />Nueva cotización</button>
    <dialog ref={dialog} aria-labelledby={titleId} className="quote-dialog m-auto w-[calc(100%-1rem)] max-w-xl overflow-hidden rounded-2xl border border-line bg-surface p-0 text-ink backdrop:bg-black/60" onCancel={event => { event.preventDefault(); if (!pending) setOpen(false); }}>
    <div className="quote-dialog-layout"><header className="flex shrink-0 items-center justify-between gap-3 border-b border-line px-5 py-3"><div><p className="section-kicker">Nueva propuesta</p><h2 id={titleId} className="text-lg font-semibold">Crear cotización</h2></div><button type="button" aria-label="Cerrar nueva cotización" disabled={pending} onClick={() => setOpen(false)} className="grid size-11 shrink-0 place-items-center rounded-xl border border-line disabled:opacity-50"><X size={20} /></button></header><div className="min-h-0 overflow-y-auto overscroll-contain p-5">
    <ActionForm intent="create" values={{}} label="Crear borrador" disabled={!products.length} onPendingChange={setPending}>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Cliente" className="sm:col-span-2"><select name="customerId" value={customerId} onChange={event => setCustomerId(event.target.value)} className={quoteInput}><option value="">Nuevo prospecto (sin registrarlo todavía)</option>{customers.map(customer => <option key={customer.id} value={customer.id}>{customer.name}</option>)}</select></FormField>
        {!customerId && <><FormField label="Nombre del prospecto" className="sm:col-span-2"><input name="contactName" value={name} onChange={e => setName(e.target.value)} required maxLength={140} className={quoteInput} /></FormField><FormField label="Correo"><input name="contactEmail" value={email} onChange={e => setEmail(e.target.value)} type="email" maxLength={200} className={quoteInput} /></FormField><FormField label="Teléfono con código de país"><input name="contactPhone" value={phone} onChange={e => setPhone(e.target.value)} type="tel" maxLength={40} className={quoteInput} /></FormField></>}
       </div>
       <section aria-label="Productos de la cotización" className="space-y-3 rounded-2xl border border-line bg-canvas p-3 sm:p-4">
         <div className="flex items-center justify-between gap-2"><h3 className="text-sm font-semibold">Productos a cotizar</h3><span className="text-xs text-muted">{items.length} de {MAX_REQUEST_ITEMS}</span></div>
         {items.map((item, index) => <div key={item.id} className="grid gap-3 rounded-xl border border-line bg-surface p-3 sm:grid-cols-[minmax(0,1fr)_100px_auto]">
           <FormField label={`Producto ${index + 1}`}><select name="productId" value={item.productId} onChange={event => changeItem(item.id, "productId", event.target.value)} required className={quoteInput}>{products.filter(product => product.id === item.productId || !items.some(other => other.productId === product.id)).map(product => <option key={product.id} value={product.id}>{product.name}</option>)}</select></FormField>
           <FormField label={`Cantidad ${index + 1}`}><input name="quantity" type="number" inputMode="numeric" min="1" max={MAX_REQUEST_QUANTITY} step="1" required value={item.quantity} onChange={event => changeItem(item.id, "quantity", event.target.value)} className={quoteInput} /></FormField>
           <button type="button" aria-label={`Quitar producto ${index + 1}`} disabled={items.length === 1} onClick={() => setItems(current => current.filter(other => other.id !== item.id))} className="inline-flex min-h-12 items-center justify-center gap-2 self-end rounded-xl border border-line px-3 text-sm text-red-700 disabled:opacity-40"><Trash2 size={18} /><span className="sm:sr-only">Quitar</span></button>
         </div>)}
         <button type="button" disabled={!availableProduct || items.length >= MAX_REQUEST_ITEMS} onClick={addItem} className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-brand-300 bg-brand-50 px-4 text-sm font-semibold text-brand-800 disabled:opacity-40"><Plus size={18} />Agregar producto</button>
         <p className="text-xs text-muted">Hasta {MAX_REQUEST_ITEMS} productos distintos, cada uno con su cantidad.</p>
       </section><p className="text-xs leading-5 text-muted">Después podrás ajustar precios y condiciones. Para un prospecto, agrega al menos un correo o teléfono.</p>
    </ActionForm>{!products.length && <p className="mt-3 text-sm text-muted">Primero registra un producto activo en el catálogo.</p>}
  </div></div></dialog></>;
}
