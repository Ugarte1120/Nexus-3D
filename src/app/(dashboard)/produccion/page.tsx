import type { Metadata } from "next";
import { getPrisma } from "@/db/client";
import { requirePrimaryBusiness } from "@/db/primary-business";
import { shortId } from "@/domain/operations/format";
import { requireAuthenticatedUser } from "@/lib/auth/require-authenticated-user";
import { nextProductionStatuses } from "@/domain/operations/production-transitions";
import { createProductionJob, updateProductionStatus } from "./actions";
import { FormField } from "../_components/form-field";
import { SubmitButton } from "../_components/submit-button";

export const metadata: Metadata={title:"Producción"};
const input="h-12 w-full rounded-xl border border-line bg-surface px-3 text-base font-normal";
const labels={QUEUED:"En cola",PRINTING:"Imprimiendo",PAUSED:"Pausado",COMPLETED:"Completado",FAILED:"Fallido",CANCELLED:"Cancelado"} as const;

export default async function ProductionPage(){
  await requireAuthenticatedUser();const business=await requirePrimaryBusiness();const prisma=getPrisma();
  const [items,printers,jobs]=await Promise.all([
    prisma.orderItem.findMany({where:{order:{businessId:business.id,status:{in:["CONFIRMED","IN_PRODUCTION"]}}},include:{order:{include:{customer:true}},product:true},orderBy:{order:{createdAt:"desc"}}}),
    prisma.printer.findMany({where:{businessId:business.id,status:{in:["AVAILABLE","PRINTING"]}},orderBy:{name:"asc"}}),
    prisma.productionJob.findMany({where:{orderItem:{order:{businessId:business.id}}},include:{printer:true,orderItem:{include:{order:{include:{customer:true}}}}},orderBy:{createdAt:"desc"}}),
  ]);
  return <div className="mx-auto max-w-7xl space-y-8 px-5 py-8 md:px-8 lg:px-10 lg:py-10"><header><p className="section-kicker">Taller</p><h2 className="mt-2 text-3xl font-semibold">Producción</h2></header>
    <details className="surface-card p-5"><summary className="cursor-pointer font-semibold text-brand-800">+ Programar trabajo</summary><form action={createProductionJob} className="mt-5 grid gap-4 md:grid-cols-3"><input type="hidden" name="requestId" value={crypto.randomUUID()}/><FormField label="Partida de pedido"><select name="orderItemId" required defaultValue="" className={input}><option value="" disabled>Selecciona una partida</option>{items.map(i=><option key={i.id} value={i.id}>PED-{shortId(i.orderId)} · {i.description}</option>)}</select></FormField><FormField label="Impresora"><select name="printerId" required defaultValue="" className={input}><option value="" disabled>Selecciona una impresora</option>{printers.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></FormField><FormField label="Cantidad de unidades"><input name="quantity" type="number" inputMode="numeric" min="1" step="1" defaultValue="1" required className={input}/></FormField><div className="md:col-span-3"><SubmitButton disabled={!items.length||!printers.length}>Agregar a producción</SubmitButton></div></form></details>
    <section className="grid gap-4 lg:grid-cols-2">{jobs.length?jobs.map(job=><article key={job.id} className="surface-card p-5"><div className="flex items-start justify-between gap-3"><div><p className="text-xs font-bold text-brand-700">JOB-{shortId(job.id)}</p><h3 className="mt-1 font-semibold">{job.orderItem.description}</h3><p className="mt-1 text-sm text-muted">{job.orderItem.order.customer?.name||"Sin cliente"} · {job.printer?.name||"Sin impresora"}</p></div><span className="rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700">{labels[job.status]}</span></div><p className="mt-4 text-sm text-muted">Cantidad: {job.quantity} · Estimado: {job.estimatedMinutes} min</p>{nextProductionStatuses(job.status).length > 0 ? <form action={updateProductionStatus} className="mt-4 flex gap-2"><input type="hidden" name="jobId" value={job.id}/><select name="status" defaultValue={job.status} className={`${input} flex-1`}>{[job.status, ...nextProductionStatuses(job.status)].map(value=><option key={value} value={value}>{labels[value]}</option>)}</select><button className="rounded-lg border border-line px-3 text-xs font-semibold">Actualizar</button></form> : null}</article>):<p className="surface-card p-12 text-center text-sm text-muted lg:col-span-2">No hay trabajos programados.</p>}</section>
  </div>;
}
