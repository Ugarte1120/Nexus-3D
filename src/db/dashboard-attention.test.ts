import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ requests: vi.fn(), orders: vi.fn(), jobs: vi.fn() }));
vi.mock("./client", () => ({ getPrisma: () => ({ quoteRequest: { findMany: mocks.requests }, order: { findMany: mocks.orders }, productionJob: { findMany: mocks.jobs } }) }));
import { getDashboardAttention } from "./dashboard-attention";

beforeEach(() => {
  vi.resetAllMocks(); mocks.requests.mockResolvedValue([]); mocks.orders.mockResolvedValue([]); mocks.jobs.mockResolvedValue([]);
});

describe("dashboard next actions", () => {
  it("bounds each list and scopes every query to the current business", async () => {
    await getDashboardAttention("shop");
    expect(mocks.requests).toHaveBeenCalledWith(expect.objectContaining({ where: { businessId: "shop", status: "NEW" }, take: 3 }));
    expect(mocks.orders).toHaveBeenCalledWith(expect.objectContaining({ where: { businessId: "shop", status: { notIn: ["COMPLETED", "CANCELLED"] }, dueDate: { not: null } }, take: 3 }));
    expect(mocks.jobs).toHaveBeenCalledWith(expect.objectContaining({ where: { status: "PAUSED", orderItem: { order: { businessId: "shop", status: { notIn: ["COMPLETED", "CANCELLED"] } } } }, take: 3 }));
  });
  it("prioritizes oldest requests and earliest deliveries, including overdue orders", async () => {
    await getDashboardAttention("shop");
    expect(mocks.requests.mock.calls[0][0].orderBy).toEqual([{ createdAt: "asc" }, { id: "asc" }]);
    expect(mocks.orders.mock.calls[0][0].orderBy).toEqual([{ dueDate: "asc" }, { id: "asc" }]);
    expect(mocks.orders.mock.calls[0][0].where.dueDate).not.toHaveProperty("gte");
  });
  it("returns the selected records without treating a preview as a total count", async () => {
    const requests = [{ id: "request", name: "Ana" }];
    mocks.requests.mockResolvedValue(requests);
    expect(await getDashboardAttention("shop")).toEqual({ requests, deliveries: [], pausedJobs: [] });
  });
});
