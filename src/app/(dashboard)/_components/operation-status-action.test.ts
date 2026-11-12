import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ order: vi.fn(), production: vi.fn(), rethrow: vi.fn() }));
vi.mock("../pedidos/actions", () => ({ updateOrderStatus: mocks.order }));
vi.mock("../produccion/actions", () => ({ updateProductionStatus: mocks.production }));
vi.mock("next/navigation", () => ({ unstable_rethrow: mocks.rethrow }));
import { submitOperationStatus } from "./operation-status-action";

beforeEach(() => { vi.resetAllMocks(); });

describe("operation status feedback", () => {
  it.each(["order", "production"])("delegates %s updates to the existing authenticated mutation", async kind => {
    const data = new FormData(); data.set("kind", kind); data.set("status", "COMPLETED");
    expect(await submitOperationStatus({}, data)).toEqual({ status: "success", message: "Estado actualizado correctamente." });
    expect(kind === "order" ? mocks.order : mocks.production).toHaveBeenCalledWith(data);
    expect(kind === "order" ? mocks.production : mocks.order).not.toHaveBeenCalled();
  });
  it("rejects unsupported operation kinds", async () => {
    expect(await submitOperationStatus({}, new FormData())).toMatchObject({ status: "error" });
    expect(mocks.order).not.toHaveBeenCalled(); expect(mocks.production).not.toHaveBeenCalled();
  });
  it("returns actionable business errors inline", async () => {
    mocks.production.mockRejectedValue(new Error("No hay material suficiente para completar la producción."));
    const data = new FormData(); data.set("kind", "production");
    expect(await submitOperationStatus({}, data)).toEqual({ status: "error", message: "No hay material suficiente para completar la producción." });
  });
  it("does not expose unexpected database errors", async () => {
    mocks.order.mockRejectedValue(new Error("postgres://secret-connection"));
    const data = new FormData(); data.set("kind", "order");
    const result = await submitOperationStatus({}, data);
    expect(result.status).toBe("error"); expect(result.message).not.toContain("secret");
  });
  it("preserves framework redirects such as expired authentication", async () => {
    const redirect = new Error("NEXT_REDIRECT");
    mocks.order.mockRejectedValue(redirect); mocks.rethrow.mockImplementation(error => { throw error; });
    const data = new FormData(); data.set("kind", "order");
    await expect(submitOperationStatus({}, data)).rejects.toBe(redirect);
  });
});
