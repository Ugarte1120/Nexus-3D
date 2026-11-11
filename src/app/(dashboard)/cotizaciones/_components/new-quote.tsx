"use client";

import { useState } from "react";
import { FormField } from "../../_components/form-field";
import { ActionForm, quoteInput } from "./action-form";

export function NewQuote({ customers, products }: {
  customers: { id: string; name: string }[]; products: { id: string; name: string }[];
}) {
  const [customerId, setCustomerId] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [productId, setProductId] = useState(products[0]?.id ?? "");
  const [quantity, setQuantity] = useState("1");
  return <details className="surface-card p-5 sm:p-6"><summary className="cursor-pointer font-semibold text-brand-800">+ Nueva cotización</summary><div className="mt-5">
    <ActionForm intent="create" values={{}} label="Crear borrador" disabled={!products.length}>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Cliente" className="sm:col-span-2"><select name="customerId" value={customerId} onChange={event => setCustomerId(event.target.value)} className={quoteInput}><option value="">Nuevo prospecto (sin registrarlo todavía)</option>{customers.map(customer => <option key={customer.id} value={customer.id}>{customer.name}</option>)}</select></FormField>
        {!customerId && <><FormField label="Nombre del prospecto" className="sm:col-span-2"><input name="contactName" value={name} onChange={e => setName(e.target.value)} required maxLength={140} className={quoteInput} /></FormField><FormField label="Correo"><input name="contactEmail" value={email} onChange={e => setEmail(e.target.value)} type="email" maxLength={200} className={quoteInput} /></FormField><FormField label="Teléfono con código de país"><input name="contactPhone" value={phone} onChange={e => setPhone(e.target.value)} type="tel" maxLength={40} className={quoteInput} /></FormField></>}
        <FormField label="Producto"><select name="productId" value={productId} onChange={e => setProductId(e.target.value)} required className={quoteInput}>{products.map(product => <option key={product.id} value={product.id}>{product.name}</option>)}</select></FormField>
        <FormField label="Cantidad"><input name="quantity" type="number" inputMode="numeric" min="1" max="1000000" step="1" required value={quantity} onChange={e => setQuantity(e.target.value)} className={quoteInput} /></FormField>
      </div><p className="text-xs leading-5 text-muted">Podrás ajustar precios, condiciones y observaciones en el detalle. La foto se toma del producto. Para un prospecto, agrega al menos un correo o teléfono.</p>
    </ActionForm>{!products.length && <p className="mt-3 text-sm text-muted">Primero registra un producto activo en el catálogo.</p>}
  </div></details>;
}
