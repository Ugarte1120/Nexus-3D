import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  claims: vi.fn(), user: vi.fn(), profile: vi.fn(), transaction: vi.fn(), lock: vi.fn(),
  count: vi.fn(), business: vi.fn(), createBusiness: vi.fn(), createProfile: vi.fn(),
}));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ auth: { getClaims: mocks.claims, getUser: mocks.user } }) }));
vi.mock("@/db/client", () => ({ getPrisma: () => ({ userProfile: { findUnique: mocks.profile }, $transaction: mocks.transaction }) }));
import { getCurrentAccount } from "./current-account";

const active = { id: "configured-id", businessId: "business", name: "Admin", email: "admin@example.com", role: "ADMIN", status: "ACTIVE" };
beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("NEXUS_INITIAL_ADMIN_USER_ID", "configured-id");
  mocks.claims.mockResolvedValue({ data: { claims: { sub: "configured-id" } }, error: null });
  mocks.user.mockResolvedValue({ data: { user: { id: "configured-id", email: "admin@example.com", email_confirmed_at: "2026-11-04" } } });
  mocks.profile.mockResolvedValue(null);
  mocks.count.mockResolvedValue(0);
  mocks.business.mockResolvedValue({ id: "business" });
  mocks.createProfile.mockResolvedValue(active);
  mocks.transaction.mockImplementation(work => work({
    $queryRaw: mocks.lock,
    userProfile: { findUnique: mocks.profile, count: mocks.count, create: mocks.createProfile },
    business: { findFirst: mocks.business, create: mocks.createBusiness },
  }));
});
afterEach(() => vi.unstubAllEnvs());

describe("verified membership and explicit initial administrator", () => {
  it("does not trust an unauthenticated request", async () => {
    mocks.claims.mockResolvedValue({ data: null, error: { message: "invalid" } });
    expect(await getCurrentAccount()).toBeNull();
    expect(mocks.profile).not.toHaveBeenCalled();
  });
  it("does not grant the first arbitrary authenticated visitor access", async () => {
    mocks.claims.mockResolvedValue({ data: { claims: { sub: "other", user_metadata: { role: "ADMIN" } } }, error: null });
    expect(await getCurrentAccount()).toBeNull();
    expect(mocks.transaction).not.toHaveBeenCalled();
  });
  it("requires a server-side UUID configuration even when there are no profiles", async () => {
    vi.stubEnv("NEXUS_INITIAL_ADMIN_USER_ID", "");
    expect(await getCurrentAccount()).toBeNull();
    expect(mocks.transaction).not.toHaveBeenCalled();
  });
  it.each(["INVITED", "DISABLED"])("denies an existing %s profile despite a valid JWT", async status => {
    mocks.profile.mockResolvedValue({ ...active, status });
    expect(await getCurrentAccount()).toBeNull();
    expect(mocks.transaction).not.toHaveBeenCalled();
  });
  it("returns the current active database-backed membership", async () => {
    mocks.profile.mockResolvedValue(active);
    expect((await getCurrentAccount())?.profile).toBe(active);
  });
  it("bootstraps only the configured verified identity under a database lock", async () => {
    expect((await getCurrentAccount())?.profile).toBe(active);
    expect(mocks.lock).toHaveBeenCalled();
    expect(mocks.createProfile).toHaveBeenCalledWith({ data: {
      id: active.id, businessId: active.businessId, email: active.email,
      name: "Administrador", role: "ADMIN", status: "ACTIVE",
    } });
  });
  it("never bootstraps an unconfirmed Auth identity", async () => {
    mocks.user.mockResolvedValue({ data: { user: { id: active.id, email: active.email, email_confirmed_at: null } } });
    expect(await getCurrentAccount()).toBeNull();
    expect(mocks.transaction).not.toHaveBeenCalled();
  });
  it("cannot use bootstrap configuration to replace established administrators", async () => {
    mocks.count.mockResolvedValue(1);
    expect(await getCurrentAccount()).toBeNull();
    expect(mocks.createProfile).not.toHaveBeenCalled();
  });
});
