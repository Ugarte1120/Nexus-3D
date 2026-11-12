import { describe, expect, it } from "vitest";
import { orderStatusActions, productionStatusActions } from "./status-actions";
import type { OrderStatus, ProductionStatus } from "@/generated/prisma/enums";

const order = (status: OrderStatus, jobs: { status: ProductionStatus; quantity: number }[] = [], quantity = 2) => ({ status, items: [{ quantity, productionJobs: jobs }] });
const statuses = (value: ReturnType<typeof orderStatusActions>) => value.map(action => action.status);

describe("contextual order actions", () => {
  it("confirms a pending order but does not prematurely offer delivery", () => {
    expect(statuses(orderStatusActions(order("PENDING")))).toEqual(["CONFIRMED", "CANCELLED"]);
    expect(statuses(orderStatusActions(order("CONFIRMED")))).toEqual(["CANCELLED"]);
  });
  it("blocks readiness until every item has enough completed units", () => {
    expect(statuses(orderStatusActions(order("IN_PRODUCTION", [{ status: "COMPLETED", quantity: 1 }])))).not.toContain("READY");
    expect(statuses(orderStatusActions({ status: "IN_PRODUCTION", items: [...order("IN_PRODUCTION", [{ status: "COMPLETED", quantity: 2 }]).items, ...order("IN_PRODUCTION").items] }))).not.toContain("READY");
    expect(statuses(orderStatusActions({ status: "CONFIRMED", items: [] }))).not.toContain("READY");
  });
  it("offers ready or delivery only after full production", () => {
    const jobs = [{ status: "COMPLETED" as const, quantity: 2 }];
    expect(statuses(orderStatusActions(order("IN_PRODUCTION", jobs)))).toContain("READY");
    expect(statuses(orderStatusActions(order("IN_PRODUCTION", jobs)))).not.toContain("COMPLETED");
    expect(orderStatusActions(order("READY", jobs))).toEqual(expect.arrayContaining([expect.objectContaining({ status: "COMPLETED", confirmation: expect.any(String) })]));
  });
  it.each(["QUEUED", "PRINTING", "PAUSED"] as const)("hides cancellation when a %s job remains", status => {
    expect(statuses(orderStatusActions(order("IN_PRODUCTION", [{ status, quantity: 2 }])))).not.toContain("CANCELLED");
  });
  it.each(["COMPLETED", "CANCELLED"] as const)("does not reopen %s orders", status => {
    expect(orderStatusActions(order(status))).toEqual([]);
  });
});

describe("contextual production actions", () => {
  it("offers start in queue, pause/complete while printing and resume when paused", () => {
    expect(statuses(productionStatusActions("QUEUED", "IN_PRODUCTION"))).toEqual(["PRINTING", "CANCELLED"]);
    expect(statuses(productionStatusActions("PRINTING", "IN_PRODUCTION"))).toEqual(["PAUSED", "COMPLETED", "FAILED", "CANCELLED"]);
    expect(productionStatusActions("PAUSED", "IN_PRODUCTION")[0].label).toBe("Reanudar impresión");
  });
  it("confirms inventory consumption and dangerous actions", () => {
    const actions = productionStatusActions("PRINTING", "IN_PRODUCTION");
    expect(actions.find(action => action.status === "COMPLETED")?.confirmation).toContain("inventario");
    for (const status of ["FAILED", "CANCELLED"]) expect(actions.find(action => action.status === status)).toMatchObject({ danger: true, confirmation: expect.any(String) });
  });
  it.each(["COMPLETED", "FAILED", "CANCELLED"] as const)("does not reopen %s jobs", status => {
    expect(productionStatusActions(status, "IN_PRODUCTION")).toEqual([]);
  });
  it.each(["COMPLETED", "CANCELLED"] as const)("blocks actions when parent order is %s", status => {
    expect(productionStatusActions("PRINTING", status)).toEqual([]);
  });
});
