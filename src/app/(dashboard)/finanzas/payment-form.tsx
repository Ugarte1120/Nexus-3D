"use client";

import { useActionState, useRef, useState } from "react";
import type { OperationState } from "@/domain/operations/status-actions";
import { ActionToast } from "../_components/action-toast";
import { FormField } from "../_components/form-field";
import { SubmitButton } from "../_components/submit-button";
import { submitPayment } from "./payment-action";

const input = "h-12 w-full rounded-xl border border-line bg-surface px-3 text-base font-normal";

export function PaymentForm({ orders, currency, initialRequestId }: {
  orders: { id: string; label: string }[]; currency: string; initialRequestId: string;
}) {
  const [orderId, setOrderId] = useState("");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [requestId, setRequestId] = useState(initialRequestId);
  const submitting = useRef(false);
  const [state, action, pending] = useActionState<OperationState, FormData>(async (previous, data) => {
    try {
      const result = await submitPayment(previous, data);
      if (result.status === "success") {
        setAmount(""); setNote(""); setOrderId(""); setRequestId(crypto.randomUUID());
      }
      return result;
    } finally { submitting.current = false; }
  }, {});

  return <>
    <form action={action} className="mt-5 grid gap-4" onSubmit={event => {
      if (pending || submitting.current) { event.preventDefault(); return; }
      submitting.current = true;
    }}>
      <input type="hidden" name="requestId" value={requestId} />
      <fieldset disabled={pending} className="grid min-w-0 gap-4">
        <FormField label="Pedido"><select name="orderId" required value={orderId} onChange={event => setOrderId(event.target.value)} className={input}><option value="" disabled>Selecciona un pedido</option>{orders.map(order => <option key={order.id} value={order.id}>{order.label}</option>)}</select></FormField>
        <FormField label={`Importe (${currency})`}><input name="amount" type="number" inputMode="decimal" min="0.01" step="0.01" required value={amount} onChange={event => setAmount(event.target.value)} className={input} /></FormField>
        <FormField label="Referencia o nota (opcional)"><input name="note" maxLength={500} value={note} onChange={event => setNote(event.target.value)} className={input} /></FormField>
        <SubmitButton disabled={!orders.length || pending}>Registrar cobro</SubmitButton>
      </fieldset>
    </form>
    <ActionToast feedback={state} />
  </>;
}
