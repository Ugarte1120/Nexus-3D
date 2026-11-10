import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ account: vi.fn(), profile: vi.fn(), download: vi.fn() }));
vi.mock("@/lib/auth/current-account", () => ({ getCurrentAccount: mocks.account }));
vi.mock("@/db/client", () => ({ getPrisma: () => ({ userProfile: { findFirst: mocks.profile } }) }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ storage: { from: () => ({ download: mocks.download }) } }) }));
import { GET } from "./route";

const id = "00000000-0000-4000-8000-000000000001";
const request = new Request(`https://nexus.example.com/api/avatars/${id}`);
beforeEach(() => { vi.resetAllMocks(); mocks.account.mockResolvedValue({ profile: { businessId: "business" } }); });

describe("private avatar endpoint", () => {
  it("requires active membership", async () => {
    mocks.account.mockResolvedValue(null);
    const response = await GET(request, { params: Promise.resolve({ id }) });
    expect(response.status).toBe(401);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(mocks.profile).not.toHaveBeenCalled();
  });
  it("rejects malformed UUIDs without querying storage", async () => {
    const response = await GET(request, { params: Promise.resolve({ id: "a".repeat(36) }) });
    expect(response.status).toBe(404);
    expect(mocks.profile).not.toHaveBeenCalled();
  });
  it("looks up profiles only within the active business", async () => {
    mocks.profile.mockResolvedValue(null);
    expect((await GET(request, { params: Promise.resolve({ id }) })).status).toBe(404);
    expect(mocks.profile).toHaveBeenCalledWith({ where: { id, businessId: "business" }, select: { avatarPath: true } });
    expect(mocks.download).not.toHaveBeenCalled();
  });
  it("rejects cross-user storage paths", async () => {
    mocks.profile.mockResolvedValue({ avatarPath: "another-user/photo.png" });
    expect((await GET(request, { params: Promise.resolve({ id }) })).status).toBe(404);
    expect(mocks.download).not.toHaveBeenCalled();
  });
  it("returns private image bytes with safe headers, not a public or signed URL", async () => {
    mocks.profile.mockResolvedValue({ avatarPath: `${id}/photo.png` });
    mocks.download.mockResolvedValue({ data: new Blob(["image bytes"], { type: "image/png" }), error: null });
    const response = await GET(request, { params: Promise.resolve({ id }) });
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("image/png");
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    expect(response.headers.get("cache-control")).toBe("private, no-store");
  });
});
