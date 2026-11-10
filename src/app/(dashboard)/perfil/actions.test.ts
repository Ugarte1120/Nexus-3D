import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  administrator: vi.fn(), current: vi.fn(), update: vi.fn(), upload: vi.fn(), remove: vi.fn(), revalidate: vi.fn(),
}));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidate }));
vi.mock("@/lib/auth/require-authenticated-user", () => ({ requireAdministrator: mocks.administrator }));
vi.mock("@/db/client", () => ({ getPrisma: () => ({ userProfile: { findUnique: mocks.current } }) }));
vi.mock("@/lib/auth/account-management", () => ({ withAccountLock: async (work: (tx: unknown) => Promise<unknown>) => work({ userProfile: { findUnique: mocks.current, update: mocks.update } }) }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ storage: { from: () => ({ upload: mocks.upload, remove: mocks.remove }) } }) }));
import { saveProfile } from "./actions";

const actor = { id: "actor", status: "ACTIVE", avatarPath: "actor/old.png" };
beforeEach(() => {
  vi.resetAllMocks();
  mocks.administrator.mockResolvedValue(actor);
  mocks.current.mockResolvedValue(actor);
  mocks.upload.mockResolvedValue({ error: null });
  mocks.remove.mockResolvedValue({ error: null });
});
function form() { const data = new FormData(); data.set("name", "My Name"); data.set("intent", "save"); return data; }

describe("self-service profile changes", () => {
  it("derives the owner from the verified account, ignoring forged identity and privilege fields", async () => {
    const data = form(); data.set("userId", "someone-else"); data.set("role", "OWNER"); data.set("status", "ACTIVE");
    expect((await saveProfile({}, data)).status).toBe("success");
    expect(mocks.update).toHaveBeenCalledWith({ where: { id: "actor" }, data: { name: "My Name" } });
  });
  it("rejects invalid image data without uploading it", async () => {
    const data = form(); data.set("avatar", new File(["<svg>"], "photo.png", { type: "image/png" }));
    expect((await saveProfile({}, data)).status).toBe("error");
    expect(mocks.upload).not.toHaveBeenCalled();
    expect(mocks.update).not.toHaveBeenCalled();
  });
  it("uses random owner-specific paths and removes the previous file only after the database change", async () => {
    const data = form(); data.set("avatar", new File([new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])], "../../other.svg", { type: "image/png" }));
    expect((await saveProfile({}, data)).status).toBe("success");
    const path = mocks.upload.mock.calls[0][0];
    expect(path).toMatch(/^actor\/[0-9a-f-]+\.png$/);
    expect(mocks.update).toHaveBeenCalledWith({ where: { id: "actor" }, data: { name: "My Name", avatarPath: path } });
    expect(mocks.remove).toHaveBeenCalledWith(["actor/old.png"]);
    expect(mocks.remove.mock.invocationCallOrder[0]).toBeGreaterThan(mocks.update.mock.invocationCallOrder[0]);
  });
  it("does not change the saved profile when upload fails", async () => {
    const data = form(); data.set("avatar", new File([new Uint8Array([255, 216, 255])], "photo.jpg", { type: "image/jpeg" }));
    mocks.upload.mockResolvedValue({ error: { message: "failure" } });
    expect((await saveProfile({}, data)).status).toBe("error");
    expect(mocks.update).not.toHaveBeenCalled();
    expect(mocks.remove).not.toHaveBeenCalled();
  });
  it("clears the avatar without touching any other user's files", async () => {
    const data = form(); data.set("intent", "remove");
    expect((await saveProfile({}, data)).status).toBe("success");
    expect(mocks.update).toHaveBeenCalledWith({ where: { id: "actor" }, data: { name: "My Name", avatarPath: null } });
    expect(mocks.remove).toHaveBeenCalledWith(["actor/old.png"]);
  });
});
