import { describe, expect, it } from "vitest";
import { Prisma } from "@/generated/prisma/client";
import { paymentOrder } from "./payment-order";

describe("payment order presentation", () => {
  it("computes the remaining cents using exact decimal arithmetic", () => {
    const order = paymentOrder({ id: "abcdef12", customer: { name: "Cliente" }, items: [{ unitPrice: new Prisma.Decimal("0.10"), quantity: 3 }], payments: [{ amount: new Prisma.Decimal("0.10") }] }, "MXN");
    expect(order.balance).toBe("0.20");
    expect(order.label).toBe("PED-ABCDEF12 · Cliente");
  });
  it("handles settled orders without a customer", () => {
    expect(paymentOrder({ id: "order", customer: null, items: [], payments: [] }, "MXN")).toMatchObject({ balance: "0.00", label: expect.stringContaining("Sin cliente") });
  });
});
