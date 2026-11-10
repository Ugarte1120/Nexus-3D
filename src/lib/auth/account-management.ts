import "server-only";

import { getPrisma } from "@/db/client";
import type { Prisma } from "@/generated/prisma/client";
import { INVITATION_LIFETIME_MS, RECOVERY_LIFETIME_MS, isUsableAccountLink } from "@/domain/users/account-validation";
import { createAdminClient } from "@/lib/supabase/admin";
import { accountLinkUrl, createAccountToken, hashAccountToken } from "./account-tokens";

export class AccountManagementError extends Error {}

export async function withAccountLock<T>(work: (tx: Prisma.TransactionClient) => Promise<T>) {
  return getPrisma().$transaction(async tx => {
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(20261104, 1)::text`;
    return work(tx);
  }, { maxWait: 10_000, timeout: 30_000 });
}

async function activeAdministrator(tx: Prisma.TransactionClient, actorId: string) {
  const actor = await tx.userProfile.findUnique({ where: { id: actorId } });
  if (!actor || actor.status !== "ACTIVE" || actor.role !== "ADMIN") {
    throw new AccountManagementError("Tu cuenta no tiene acceso para administrar usuarios.");
  }
  return actor;
}

export async function issueAccountLink(actorId: string, input: { email?: string; name?: string; userId?: string; recovery?: boolean }) {
  const admin = createAdminClient();
  const { token, tokenHash } = createAccountToken();
  const url = accountLinkUrl(token);
  let createdAuthId: string | undefined;
  try {
    const result = await withAccountLock(async tx => {
      const actor = await activeAdministrator(tx, actorId);
      let target = input.userId
        ? await tx.userProfile.findFirst({ where: { id: input.userId, businessId: actor.businessId } })
        : await tx.userProfile.findUnique({ where: { email: input.email! } });
      if (!target && input.email && input.name && !input.userId && !input.recovery) {
        const { data, error } = await admin.auth.admin.createUser({ email: input.email, email_confirm: false });
        if (error || !data.user) throw new AccountManagementError("No se pudo crear la cuenta. Comprueba que el correo no exista ya en Supabase.");
        createdAuthId = data.user.id;
        target = await tx.userProfile.create({ data: {
          id: data.user.id, businessId: actor.businessId, email: input.email,
          name: input.name, status: "INVITED", role: "ADMIN",
        } });
      }
      if (!target || target.businessId !== actor.businessId || target.status === "DISABLED") {
        throw new AccountManagementError("La cuenta no existe o está desactivada.");
      }
      if (input.recovery ? target.status !== "ACTIVE" : target.status !== "INVITED") {
        throw new AccountManagementError("La cuenta ya está activa. Usa la opción de recuperar contraseña.");
      }
      const now = new Date();
      await tx.accountLink.updateMany({ where: { userId: target.id, usedAt: null, revokedAt: null }, data: { revokedAt: now } });
      const expiresAt = new Date(now.getTime() + (input.recovery ? RECOVERY_LIFETIME_MS : INVITATION_LIFETIME_MS));
      await tx.accountLink.create({ data: {
        userId: target.id, createdById: actor.id, type: input.recovery ? "RECOVERY" : "INVITATION", tokenHash, expiresAt,
      } });
      return { url, expiresAt: expiresAt.toISOString() };
    });
    return result;
  } catch (error) {
    // Compensate only for the Auth identity created by this attempt, never an existing account.
    if (createdAuthId) {
      try {
        if (!await getPrisma().userProfile.findUnique({ where: { id: createdAuthId } })) {
          await admin.auth.admin.deleteUser(createdAuthId);
        }
      } catch { /* Leave a recoverable orphan rather than delete a possibly committed identity. */ }
    }
    throw error;
  }
}

export async function setAccountEnabled(actorId: string, targetId: string, enabled: boolean) {
  await withAccountLock(async tx => {
    const actor = await activeAdministrator(tx, actorId);
    const target = await tx.userProfile.findFirst({ where: { id: targetId, businessId: actor.businessId } });
    if (!target || target.status === "INVITED") throw new AccountManagementError("La cuenta aún no ha aceptado su invitación.");
    if (!enabled && target.status === "ACTIVE" && await tx.userProfile.count({
      where: { businessId: actor.businessId, status: "ACTIVE", role: "ADMIN" },
    }) <= 1) throw new AccountManagementError("No puedes desactivar al último administrador activo.");
    await tx.userProfile.update({ where: { id: target.id }, data: { status: enabled ? "ACTIVE" : "DISABLED" } });
    await tx.accountLink.updateMany({ where: { userId: target.id, usedAt: null, revokedAt: null }, data: { revokedAt: new Date() } });
  });
}

export async function revokeAccountLink(actorId: string, linkId: string) {
  await withAccountLock(async tx => {
    const actor = await activeAdministrator(tx, actorId);
    await tx.accountLink.updateMany({
      where: { id: linkId, user: { businessId: actor.businessId }, usedAt: null, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  });
}

export async function redeemAccountLink(token: string, password: string) {
  const admin = createAdminClient();
  return withAccountLock(async tx => {
    const link = await tx.accountLink.findUnique({ where: { tokenHash: hashAccountToken(token) }, include: { user: true } });
    if (!link || !isUsableAccountLink(link) ||
      (link.type === "INVITATION" ? link.user.status !== "INVITED" : link.user.status !== "ACTIVE")) {
      throw new AccountManagementError("El enlace no es válido, venció o fue revocado. Solicita uno nuevo al administrador.");
    }
    const { error } = await admin.auth.admin.updateUserById(link.userId, { password, email_confirm: true });
    if (error) throw new AccountManagementError("No se pudo guardar la contraseña. Usa una contraseña nueva y segura e intenta nuevamente.");
    await tx.userProfile.update({ where: { id: link.userId }, data: { status: "ACTIVE" } });
    await tx.accountLink.updateMany({ where: { userId: link.userId, usedAt: null, revokedAt: null }, data: { revokedAt: new Date() } });
    await tx.accountLink.update({ where: { id: link.id }, data: { usedAt: new Date(), revokedAt: null } });
    return link.user.email;
  });
}
