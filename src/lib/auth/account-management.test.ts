import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  const tx = {
    $queryRaw: vi.fn(),
    userProfile: { findUnique: vi.fn(), findFirst: vi.fn(), count: vi.fn(), create: vi.fn(), update: vi.fn() },
    accountLink: { findUnique: vi.fn(), updateMany: vi.fn(), create: vi.fn(), update: vi.fn() },
  };
  const auth = { createUser: vi.fn(), updateUserById: vi.fn(), deleteUser: vi.fn() };
  return { tx, auth, transaction: vi.fn() };
});

vi.mock("@/db/client", () => ({ getPrisma: () => ({ $transaction: mocks.transaction, userProfile: mocks.tx.userProfile }) }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => ({ auth: { admin: mocks.auth } }) }));
import { issueAccountLink, redeemAccountLink, revokeAccountLink, setAccountEnabled } from "./account-management";
import { hashAccountToken } from "./account-tokens";

const actor = { id: "actor", businessId: "business", email: "admin@example.com", status: "ACTIVE", role: "ADMIN" };
const invitee = { id: "invitee", businessId: "business", email: "invited@example.com", status: "INVITED", role: "ADMIN" };

afterEach(() => vi.unstubAllEnvs());

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("NEXUS_APP_URL", "https://nexus.example.com");
  mocks.transaction.mockImplementation(work => work(mocks.tx));
  mocks.tx.userProfile.findUnique.mockImplementation(async ({ where }) => where.id === actor.id ? actor : null);
  mocks.tx.userProfile.findFirst.mockResolvedValue(invitee);
  mocks.tx.userProfile.create.mockResolvedValue(invitee);
  mocks.tx.userProfile.count.mockResolvedValue(2);
  mocks.auth.createUser.mockResolvedValue({ data: { user: { id: "invitee" } }, error: null });
  mocks.auth.updateUserById.mockResolvedValue({ error: null });
});

describe("administrator membership management", () => {
  it("creates an unconfirmed Auth account without email and stores only the invite digest", async () => {
    const result = await issueAccountLink(actor.id, { email: invitee.email, name: "Invited user" });
    expect(mocks.auth.createUser).toHaveBeenCalledWith({ email: invitee.email, email_confirm: false });
    const data = mocks.tx.accountLink.create.mock.calls[0][0].data;
    const token = new URLSearchParams(new URL(result.url).hash.slice(1)).get("token")!;
    expect(data.tokenHash).toBe(hashAccountToken(token));
    expect(JSON.stringify(data)).not.toContain(token);
    expect(data.type).toBe("INVITATION");
    expect(data.expiresAt.getTime() - Date.now()).toBeGreaterThan(23 * 60 * 60 * 1000);
    expect(mocks.tx.$queryRaw).toHaveBeenCalled();
  });
  it("revalidates the administrator under the transaction lock", async () => {
    mocks.tx.userProfile.findUnique.mockResolvedValue({ ...actor, status: "DISABLED" });
    await expect(issueAccountLink(actor.id, { email: invitee.email, name: "User" })).rejects.toThrow("no tiene acceso");
    expect(mocks.auth.createUser).not.toHaveBeenCalled();
    expect(mocks.tx.accountLink.create).not.toHaveBeenCalled();
  });
  it("rejects attempts to generate links across businesses", async () => {
    mocks.tx.userProfile.findFirst.mockResolvedValue({ ...invitee, businessId: "other" });
    await expect(issueAccountLink(actor.id, { userId: invitee.id })).rejects.toThrow("no existe");
    expect(mocks.tx.accountLink.create).not.toHaveBeenCalled();
  });
  it("never uses an invitation to reset an already-active account", async () => {
    mocks.tx.userProfile.findFirst.mockResolvedValue({ ...invitee, status: "ACTIVE" });
    await expect(issueAccountLink(actor.id, { userId: invitee.id })).rejects.toThrow("recuperar contraseña");
    expect(mocks.auth.updateUserById).not.toHaveBeenCalled();
  });
  it("generates a one-hour recovery link and invalidates previous links", async () => {
    mocks.tx.userProfile.findFirst.mockResolvedValue({ ...invitee, status: "ACTIVE" });
    await issueAccountLink(actor.id, { userId: invitee.id, recovery: true });
    const data = mocks.tx.accountLink.create.mock.calls[0][0].data;
    expect(data.type).toBe("RECOVERY");
    expect(data.expiresAt.getTime() - Date.now()).toBeLessThanOrEqual(60 * 60 * 1000);
    expect(mocks.tx.accountLink.updateMany).toHaveBeenCalledWith(expect.objectContaining({ where: { userId: invitee.id, usedAt: null, revokedAt: null } }));
  });
  it("does not create a profile or link when Auth creation fails", async () => {
    mocks.auth.createUser.mockResolvedValue({ data: { user: null }, error: { message: "failure" } });
    await expect(issueAccountLink(actor.id, { email: invitee.email, name: "User" })).rejects.toThrow("No se pudo crear");
    expect(mocks.tx.userProfile.create).not.toHaveBeenCalled();
    expect(mocks.tx.accountLink.create).not.toHaveBeenCalled();
  });
  it("protects the last active administrator", async () => {
    mocks.tx.userProfile.findFirst.mockResolvedValue(actor);
    mocks.tx.userProfile.count.mockResolvedValue(1);
    await expect(setAccountEnabled(actor.id, actor.id, false)).rejects.toThrow("último administrador");
    expect(mocks.tx.userProfile.update).not.toHaveBeenCalled();
  });
  it("disables another administrator and revokes pending links", async () => {
    mocks.tx.userProfile.findFirst.mockResolvedValue({ ...invitee, status: "ACTIVE" });
    await setAccountEnabled(actor.id, invitee.id, false);
    expect(mocks.tx.userProfile.update).toHaveBeenCalledWith({ where: { id: invitee.id }, data: { status: "DISABLED" } });
    expect(mocks.tx.accountLink.updateMany).toHaveBeenCalled();
  });
  it("scopes revocation to the administrator's business", async () => {
    await revokeAccountLink(actor.id, "link");
    expect(mocks.tx.accountLink.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: "link", user: { businessId: actor.businessId }, usedAt: null, revokedAt: null },
    }));
  });
});

describe("manual account link acceptance", () => {
  const fresh = () => ({ id: "link", userId: invitee.id, type: "INVITATION", expiresAt: new Date(Date.now() + 60_000), usedAt: null, revokedAt: null, user: invitee });
  it.each(["expired", "used", "revoked", "disabled"])("rejects a %s link before changing credentials", async state => {
    const link = fresh();
    const invalid = state === "expired" ? { ...link, expiresAt: new Date(0) }
      : state === "used" ? { ...link, usedAt: new Date() }
      : state === "revoked" ? { ...link, revokedAt: new Date() }
      : { ...link, user: { ...invitee, status: "DISABLED" } };
    mocks.tx.accountLink.findUnique.mockResolvedValue(invalid);
    await expect(redeemAccountLink("secret", "long-password")).rejects.toThrow("enlace no es válido");
    expect(mocks.auth.updateUserById).not.toHaveBeenCalled();
  });
  it("activates membership only after the password update succeeds", async () => {
    mocks.tx.accountLink.findUnique.mockResolvedValue(fresh());
    mocks.auth.updateUserById.mockResolvedValue({ error: { message: "failure" } });
    await expect(redeemAccountLink("secret", "long-password")).rejects.toThrow("contraseña");
    expect(mocks.tx.userProfile.update).not.toHaveBeenCalled();
    expect(mocks.tx.accountLink.update).not.toHaveBeenCalled();
  });
  it("confirms the identity, activates membership and consumes the link once", async () => {
    const link = fresh();
    mocks.tx.accountLink.findUnique.mockResolvedValue(link);
    mocks.tx.accountLink.update.mockImplementation(async ({ data }) => Object.assign(link, data));
    expect(await redeemAccountLink("secret", "long-password")).toBe(invitee.email);
    expect(mocks.auth.updateUserById).toHaveBeenCalledWith(invitee.id, { password: "long-password", email_confirm: true });
    expect(mocks.tx.userProfile.update).toHaveBeenCalledWith({ where: { id: invitee.id }, data: { status: "ACTIVE" } });
    await expect(redeemAccountLink("secret", "long-password")).rejects.toThrow("enlace no es válido");
    expect(mocks.auth.updateUserById).toHaveBeenCalledTimes(1);
  });
});
