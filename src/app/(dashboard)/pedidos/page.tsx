import type { Metadata } from "next";
import { getPrisma } from "@/db/client";
import { requirePrimaryBusiness } from "@/db/primary-business";
import { formatMoney, shortId } from "@/domain/operations/format";
import { requireAuthenticatedUser } from "@/lib/auth/require-authenticated-user";
import { createOrder, updateOrderStatus } from "./actions";

export const metadata: Metadata = { title: "Pedidos" };
const input="h-10 rounded-lg border border-line bg-surface px-3 text-sm";
const labels={PENDING:"Pendiente",CONFIRMED:"Confirmado",IN_PRODUCTION:"En producción",READY:"Listo",COMPLETED:"Completado",CANCELLED:"Cancelado"} as const;

export default async function OrdersPage(){
  await requireAuthenticatedUser();const business=await requirePrimaryBusiness();const prisma=getPrisma();
  const [customers,products,orders]=await Promise.all([prisma.customer.findMany({where:{businessId:business.id},orderBy:{name:"asc"}}),prisma.product.findMany({where:{businessId:business.id,isActive:true},orderBy:{name:"asc"}}),prisma.order.findMany({where:{businessId:business.id},include:{customer:true,items:true,payments:true},orderBy:{createdAt:"desc"}})]);
  return <div className="mx-auto max-w-7xl space-y-8 px-5 py-8 md:px-8 lg:px-10 lg:py-10"><header><p className="section-kicker">Cumplimiento</p><h2 className="mt-2 text-3xl font-semibold">Pedidos</h2></header>
    <section className="surface-card p-6"><h3 className="section-title">Pedido directo</h3><form action={createOrder} className="mt-5 grid gap-3 md:grid-cols-3"><select name="customerId" required defaultValue="" className={input}><option value="" disabled>Cliente</option>{customers.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select><select name="productId" required defaultValue="" className={input}><option value="" disabled>Producto</option>{products.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select><input name="quantity" type="number" min="1" step="1" defaultValue="1" required className={input}/><input name="dueDate" type="date" className={input}/><input name="notes" placeholder="Notas" className={`${input} md:col-span-2`}/><button disabled={!customers.length||!products.length} className="rounded-lg bg-brand-950 px-4 py-2 text-sm font-bold text-white disabled:opacity-40 md:col-span-3">Crear pedido</button></form></section>
    <section className="surface-card divide-y divide-line overflow-hidden">{orders.length?orders.map(order=>{const total=order.items.reduce((s,i)=>s+Number(i.unitPrice)*i.quantity,0);const paid=order.payments.reduce((s,p)=>s+Number(p.amount),0);return <article key={order.id} className="grid gap-4 px-6 py-5 lg:grid-cols-[1fr_auto] lg:items-center"><div><p className="text-xs font-bold text-brand-700">PED-{shortId(order.id)}</p><h3 className="mt-1 font-semibold">{order.customer?.name||"Sin cliente"}</h3><p className="mt-1 text-sm text-muted">{order.items.map(i=>`${i.quantity} × ${i.description}`).join(", ")}</p><p className="mt-2 text-sm"><strong>{formatMoney(total,business.currencyCode)}</strong> · Pagado {formatMoney(paid,business.currencyCode)}</p></div><form action={updateOrderStatus} className="flex gap-2"><input type="hidden" name="orderId" value={order.id}/><select name="status" defaultValue={order.status} className={input}>{Object.entries(labels).map(([v,l])=><option key={v} value={v}>{l}</option>)}</select><button className="rounded-lg border border-line px-3 text-xs font-semibold">Actualizar</button></form></article>}):<p className="p-12 text-center text-sm text-muted">No hay pedidos registrados.</p>}</section>
  </div>;
}
