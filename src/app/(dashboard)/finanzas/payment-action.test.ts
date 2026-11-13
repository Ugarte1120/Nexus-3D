import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ addPayment: vi.fn(), rethrow: vi.fn() }));
vi.mock("./actions", () => ({ addPayment: mocks.addPayment }));
vi.mock("next/navigation", () => ({ unstable_rethrow: mocks.rethrow }));
import { submitPayment } from "./payment-action";

beforeEach(() => vi.resetAllMocks());

describe("payment form feedback", () => {
  it("returns success after recording the payment", async () => {
    const data = new FormData();
    expect(await submitPayment({}, data)).toEqual({ status: "success", message: "Cobro registrado correctamente." });
    expect(mocks.addPayment).toHaveBeenCalledWith(data);
  });
  it.each([
    "El cobro supera el saldo pendiente del pedido.",
    "No se puede cobrar un pedido cancelado.",
    "La referencia de cobro ya se utilizó con otros datos.",
  ])("returns expected validation without a runtime error: %s", async message => {
    mocks.addPayment.mockRejectedValue(new Error(message));
    expect(await submitPayment({}, new FormData())).toEqual({ status: "error", message });
  });
  it("translates amount validation", async () => {
    mocks.addPayment.mockRejectedValue(new Error("amount must have at most 2 decimal places"));
    expect(await submitPayment({}, new FormData())).toMatchObject({ status: "error", message: expect.stringContaining("dos decimales") });
  });
  it("does not expose internal errors", async () => {
    mocks.addPayment.mockRejectedValue(new Error("database connection secret"));
    const result = await submitPayment({}, new FormData());
    expect(result.status).toBe("error");
    expect(result.message).not.toContain("secret");
  });
  it("preserves Next.js redirects and framework errors", async () => {
    const redirect = new Error("NEXT_REDIRECT");
    mocks.addPayment.mockRejectedValue(redirect);
    mocks.rethrow.mockImplementation(() => { throw redirect; });
    await expect(submitPayment({}, new FormData())).rejects.toBe(redirect);
  });
});
