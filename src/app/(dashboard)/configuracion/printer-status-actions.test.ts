import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ auth: vi.fn(), business: vi.fn(), update: vi.fn(), revalidate: vi.fn() }));
vi.mock("@/lib/auth/require-authenticated-user", () => ({ requireAuthenticatedUser: mocks.auth }));
vi.mock("@/db/client", () => ({ getPrisma: () => ({ business: { findFirst: mocks.business }, printer: { updateMany: mocks.update } }) }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidate, updateTag: vi.fn() }));
vi.mock("@/db/primary-business", () => ({ PRIMARY_BUSINESS_CACHE_TAG: "primary-business" }));
import { updatePrinterStatus } from "./actions";

const form = (status = "MAINTENANCE") => {
  const data = new FormData(); data.set("printerId", "printer"); data.set("status", status); return data;
};
beforeEach(() => {
  vi.resetAllMocks();
  mocks.business.mockResolvedValue({ id: "business" });
  mocks.update.mockResolvedValue({ count: 1 });
});

describe("printer status updates", () => {
  it.each(["PLANNED", "AVAILABLE", "PRINTING", "MAINTENANCE", "OUT_OF_SERVICE"])("persists %s and reports the saved status", async status => {
    expect(await updatePrinterStatus({}, form(status))).toEqual({ status: "success", message: "Estado de la impresora actualizado correctamente.", printerStatus: status });
    expect(mocks.update).toHaveBeenCalledExactlyOnceWith({ where: { id: "printer", businessId: "business" }, data: { status } });
    expect(mocks.revalidate).toHaveBeenCalledWith("/configuracion");
    expect(mocks.revalidate).toHaveBeenCalledWith("/produccion");
  });
  it("does not claim success when no matching printer was updated", async () => {
    mocks.update.mockResolvedValue({ count: 0 });
    expect(await updatePrinterStatus({}, form())).toMatchObject({ status: "error", message: expect.stringContaining("ya no está disponible") });
    expect(mocks.revalidate).not.toHaveBeenCalled();
  });
  it("returns a visible validation error without changing data", async () => {
    const missing = form(); missing.delete("printerId");
    for (const data of [missing, form("INVALID")]) expect(await updatePrinterStatus({}, data)).toMatchObject({ status: "error" });
    expect(mocks.update).not.toHaveBeenCalled();
  });
  it("handles an unconfigured business without updating printers", async () => {
    mocks.business.mockResolvedValue(null);
    expect(await updatePrinterStatus({}, form())).toMatchObject({ status: "error", message: expect.stringContaining("Configura el negocio") });
    expect(mocks.update).not.toHaveBeenCalled();
  });
  it("returns a retryable error when persistence fails", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.update.mockRejectedValue(new Error("offline"));
    expect(await updatePrinterStatus({}, form())).toMatchObject({ status: "error", message: expect.stringContaining("Intenta nuevamente") });
    expect(mocks.revalidate).not.toHaveBeenCalled();
    log.mockRestore();
  });
  it("requires authentication before accessing the database", async () => {
    mocks.auth.mockRejectedValue(new Error("Unauthorized"));
    await expect(updatePrinterStatus({}, form())).rejects.toThrow("Unauthorized");
    expect(mocks.business).not.toHaveBeenCalled();
    expect(mocks.update).not.toHaveBeenCalled();
  });
});
