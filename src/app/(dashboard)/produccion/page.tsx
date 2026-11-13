import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { getPrisma } from "@/db/client";
import { requirePrimaryBusiness } from "@/db/primary-business";
import { shortId } from "@/domain/operations/format";
import { closedProductionStatuses, productionLabels } from "@/domain/operations/status-actions";
import { productionInclude } from "@/lib/operations/queries";
import { requireAuthenticatedUser } from "@/lib/auth/require-authenticated-user";
import { createProductionJob } from "./actions";
import { FormField } from "../_components/form-field";
import { SubmitButton } from "../_components/submit-button";
import { ProductionCard } from "../_components/operation-cards";
import { OperationsInbox } from "../_components/operations-inbox";
import { operationsInboxKey } from "@/domain/operations/inbox-state";

export const metadata: Metadata={title:"Producción"};
const input="h-12 w-full rounded-xl border border-line bg-surface px-3 text-base font-normal";

export default async function ProductionPage({ searchParams }: { searchParams?: Promise<{ pedido?: string }> } = {}){
  const actor = await requireAuthenticatedUser();const business=await requirePrimaryBusiness();const prisma=getPrisma();
  const inboxKey = operationsInboxKey("production", business.id, actor.sub);
  const requestedOrder = (await searchParams)?.pedido;
  const orderId = requestedOrder && /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i.test(requestedOrder) ? requestedOrder : undefined;
  const [items,printers,jobs]=await Promise.all([
    prisma.orderItem.findMany({where:{order:{businessId:business.id,status:{in:["CONFIRMED","IN_PRODUCTION"]},...(orderId ? { id: orderId } : {})}},include:{order:{include:{customer:true}},product:true},orderBy:{order:{createdAt:"desc"}}}),
    prisma.printer.findMany({where:{businessId:business.id,status:{in:["AVAILABLE","PRINTING"]}},orderBy:{name:"asc"}}),
    prisma.productionJob.findMany({where:{orderItem:{order:{businessId:business.id}}},include:productionInclude,orderBy:{createdAt:"desc"}}),
  ]);
  return <div className="mx-auto max-w-7xl space-y-6 px-5 py-8 md:px-8 lg:px-10 lg:py-10"><header><p className="section-kicker">Taller</p><h2 className="mt-2 text-3xl font-semibold">Producción</h2><p className="mt-2 text-sm text-muted">Organiza el taller y avanza cada trabajo con acciones directas.</p></header>
    <details id="programar-trabajo" open={Boolean(orderId)} className="surface-card group scroll-mt-5 overflow-hidden">
      <summary className="flex min-h-14 list-none cursor-pointer items-center gap-3 px-5 py-4 font-semibold [&::-webkit-details-marker]:hidden"><Plus aria-hidden="true" className="size-5 text-brand-700 transition group-open:rotate-45" />Programar trabajo</summary>
      <div className="border-t border-line p-4 sm:p-6">
        {orderId && <p className="mb-4 text-sm text-muted">Programando partidas de PED-{shortId(orderId)}. <Link href="/produccion#programar-trabajo" className="font-semibold text-brand-800 underline">Ver todos los pedidos</Link></p>}
        {(!items.length || !printers.length) && <p className="mb-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">Necesitas una partida de un pedido confirmado y una impresora disponible para programar.</p>}
        <form action={createProductionJob} className="grid gap-4 md:grid-cols-3"><input type="hidden" name="requestId" value={crypto.randomUUID()}/><FormField label="Partida de pedido"><select name="orderItemId" required defaultValue={orderId && items.length === 1 ? items[0].id : ""} className={input}><option value="" disabled>Selecciona una partida</option>{items.map(i=><option key={i.id} value={i.id}>PED-{shortId(i.orderId)} · {i.description}</option>)}</select></FormField><FormField label="Impresora"><select name="printerId" required defaultValue="" className={input}><option value="" disabled>Selecciona una impresora</option>{printers.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></FormField><FormField label="Cantidad de unidades"><input name="quantity" type="number" inputMode="numeric" min="1" step="1" defaultValue="1" required className={input}/></FormField><div className="md:col-span-3"><SubmitButton disabled={!items.length||!printers.length}>Agregar a producción</SubmitButton></div></form>
      </div>
    </details>
    <OperationsInbox key={inboxKey} storageKey={inboxKey} labels={productionLabels} closedStatuses={closedProductionStatuses} emptyMessage="Programa el primer trabajo para comenzar el seguimiento del taller." rows={jobs.map(job => ({
      id: job.id, status: job.status,
      search: `${job.id} JOB-${shortId(job.id)} PED-${shortId(job.orderItem.order.id)} ${job.orderItem.order.quoteId ? `COT-${shortId(job.orderItem.order.quoteId)}` : "Pedido directo"} ${job.orderItem.order.customer?.name ?? ""} ${job.orderItem.description} ${job.printer?.name ?? ""}`,
      content: <ProductionCard job={job} />,
    }))} />
  </div>;
}
