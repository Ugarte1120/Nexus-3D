import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ material: vi.fn(), movement: vi.fn(), rethrow: vi.fn() }));
vi.mock("./actions", () => ({ createMaterial: mocks.material, addInventoryMovement: mocks.movement }));
vi.mock("next/navigation", () => ({ unstable_rethrow: mocks.rethrow }));
import { submitInventoryMovement, submitMaterial } from "./form-actions";

beforeEach(() => vi.resetAllMocks());

describe("inventory form feedback", () => {
  it.each([
    [submitMaterial, mocks.material, "Material guardado"],
    [submitInventoryMovement, mocks.movement, "Movimiento registrado"],
  ] as const)("confirms a successful operation", async (submit, mutation, message) => {
    const data = new FormData();
    expect(await submit({}, data)).toMatchObject({ status: "success", message: expect.stringContaining(message) });
    expect(mutation).toHaveBeenCalledWith(data);
  });
  it("explains insufficient stock without throwing a runtime error", async () => {
    const message = "No hay material suficiente para registrar la salida.";
    mocks.movement.mockRejectedValue(new Error(message));
    expect(await submitInventoryMovement({}, new FormData())).toEqual({ status: "error", message });
  });
  it.each(["quantity must have at most 3 decimal places", "unitCost must be numeric", "name is required", "note is too long"])("translates validation: %s", async message => {
    mocks.material.mockRejectedValue(new Error(message));
    expect(await submitMaterial({}, new FormData())).toMatchObject({ status: "error", message: expect.stringContaining("Revisa el campo") });
  });
  it("does not leak unexpected server errors", async () => {
    mocks.movement.mockRejectedValue(new Error("database password secret"));
    const result = await submitInventoryMovement({}, new FormData());
    expect(result.status).toBe("error");
    expect(result.message).toContain("Tus datos se conservan");
    expect(result.message).not.toContain("secret");
  });
  it("preserves framework redirects", async () => {
    const redirect = new Error("NEXT_REDIRECT");
    mocks.material.mockRejectedValue(redirect);
    mocks.rethrow.mockImplementation(() => { throw redirect; });
    await expect(submitMaterial({}, new FormData())).rejects.toBe(redirect);
  });
});
