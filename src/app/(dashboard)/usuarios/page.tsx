import type { Metadata } from "next";
import { getPrisma } from "@/db/client";
import { requireAdministrator } from "@/lib/auth/require-authenticated-user";
import { UserActionForm } from "./user-action-form";
import { UserAvatar } from "../_components/user-avatar";

export const metadata: Metadata = { title: "Usuarios" };
const statuses = { ACTIVE: "Activo", INVITED: "Invitación pendiente", DISABLED: "Desactivado" };
const statusStyles = {
  ACTIVE: "border-emerald-200 bg-emerald-50 text-emerald-800",
  INVITED: "border-amber-200 bg-amber-50 text-amber-900",
  DISABLED: "border-slate-200 bg-slate-100 text-slate-600",
};

export default async function UsersPage() {
  const actor = await requireAdministrator();
  const users = await getPrisma().userProfile.findMany({
    where: { businessId: actor.businessId }, orderBy: { createdAt: "asc" },
    include: { accountLinks: { orderBy: { createdAt: "desc" }, take: 1, select: { id: true, expiresAt: true, usedAt: true, revokedAt: true, type: true } } },
  });
  const configured = Boolean(process.env.SUPABASE_SECRET_KEY);
  return <div className="mx-auto max-w-7xl space-y-8 px-5 py-8 md:px-8 lg:px-10">
    <header><p className="section-kicker">Acceso al negocio</p><h2 className="mt-2 text-3xl font-semibold">Usuarios</h2><p className="mt-3 text-sm leading-6 text-muted">Todas las cuentas invitadas tendrán acceso de administrador. No se envían correos automáticos.</p></header>
    {!configured && <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">Falta configurar SUPABASE_SECRET_KEY en el servidor para crear cuentas y enlaces.</p>}
    <section className="surface-card overflow-hidden">
      <div className="border-b border-brand-100 bg-brand-50 px-5 py-5 sm:px-6">
        <h3 className="section-title">Invitar administrador</h3>
        <p className="mt-2 text-sm leading-6 text-brand-800">Genera un enlace privado y compártelo con la persona que quieres invitar.</p>
      </div>
      <div className="p-5 sm:p-6"><UserActionForm intent="invite" label="Generar invitación (24 horas)" /></div>
    </section>
    <section className="space-y-4" aria-label="Usuarios del negocio">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="section-title">Usuarios del negocio</h3>
        <span className="rounded-full border border-line bg-surface px-3 py-1 text-xs font-semibold text-muted">{users.length} {users.length === 1 ? "usuario" : "usuarios"}</span>
      </div>
      {users.map(user => {
      const link = user.accountLinks[0];
      const pending = link && !link.usedAt && !link.revokedAt;
      return <article key={user.id} className="surface-card p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex min-w-0 items-start gap-3">
            <div className="shrink-0"><UserAvatar id={user.id} name={user.name} hasAvatar={Boolean(user.avatarPath)} version={user.updatedAt.getTime()} /></div>
            <div className="min-w-0"><h4 className="font-semibold">{user.name}{user.id === actor.id ? " (tú)" : ""}</h4><p className="mt-1 text-sm text-muted">{user.email}</p><p className="mt-2 text-xs font-medium text-muted">Administrador</p></div>
          </div>
          <div className="flex max-w-full shrink-0 flex-wrap items-start gap-3 self-start">
            <span className={`mt-2 inline-flex shrink-0 items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold ${statusStyles[user.status]}`}>
              <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />{statuses[user.status]}
            </span>
            {user.status === "ACTIVE" && <>
              <UserActionForm intent="recovery" userId={user.id} label="Generar recuperación (1 hora)" />
              <UserActionForm intent="disable" userId={user.id} label="Desactivar acceso" />
            </>}
            {user.status === "DISABLED" && <UserActionForm intent="enable" userId={user.id} label="Reactivar acceso" />}
          </div>
        </div>
        {pending && <p className={`mt-5 rounded-xl border px-4 py-3 text-sm leading-6 ${link.expiresAt > new Date() ? "border-brand-100 bg-brand-50 text-brand-800" : "border-amber-200 bg-amber-50 text-amber-900"}`}>{link.expiresAt > new Date() ? "Enlace pendiente" : "Enlace vencido"} · {link.type === "RECOVERY" ? "Recuperación" : "Invitación"} · Vencimiento: {link.expiresAt.toLocaleString("es-MX")}</p>}
        {(user.status === "INVITED" || pending) && <div className="mt-5 grid items-start gap-3 border-t border-line pt-5 md:grid-cols-2 xl:grid-cols-3">
          {user.status === "INVITED" && <UserActionForm intent="regenerate" userId={user.id} label="Generar nueva invitación" />}
          {pending && <UserActionForm intent="revoke" linkId={link.id} label="Revocar enlace" />}
        </div>}
      </article>;
    })}</section>
  </div>;
}
