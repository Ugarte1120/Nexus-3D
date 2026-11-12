import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  quoteRequest: { count: vi.fn() }, quote: { count: vi.fn() },
  order: { count: vi.fn() }, productionJob: { count: vi.fn() },
  levels: vi.fn(),
}));
vi.mock("./client", () => ({ getPrisma: () => mocks }));
vi.mock("./inventory-levels", () => ({ getInventoryLevels: mocks.levels }));

import { getPendingCounts } from "./pending-counts";

beforeEach(() => {
  vi.resetAllMocks();
  mocks.quoteRequest.count.mockResolvedValue(2);
  mocks.quote.count.mockResolvedValue(3);
  mocks.order.count.mockResolvedValue(4);
  mocks.productionJob.count.mockResolvedValue(5);
  mocks.levels.mockResolvedValue([{ low: true }, { low: false }, { low: true }]);
});

describe("pending counts", () => {
  it("combines requests and quotes and counts low-stock materials, not movements", async () => {
    expect(await getPendingCounts("business")).toEqual({
      "/cotizaciones": 5, "/pedidos": 4, "/produccion": 5, "/inventario": 2,
    });
  });

  it("scopes every query to the business and only includes actionable states", async () => {
    await getPendingCounts("business");
    expect(mocks.quoteRequest.count).toHaveBeenCalledWith({ where: { businessId: "business", status: "NEW" } });
    expect(mocks.quote.count).toHaveBeenCalledWith({ where: { businessId: "business", supersededAt: null, OR: [
      { status: "DRAFT" }, { status: "ACCEPTED", order: null },
    ] } });
    expect(mocks.order.count).toHaveBeenCalledWith({ where: { businessId: "business", status: { in: ["PENDING", "READY"] } } });
    expect(mocks.productionJob.count).toHaveBeenCalledWith({ where: {
      status: { in: ["QUEUED", "PAUSED", "FAILED"] },
      orderItem: { order: { businessId: "business", status: { notIn: ["COMPLETED", "CANCELLED"] } } },
    } });
    expect(mocks.levels).toHaveBeenCalledWith("business");
  });

  it("returns zeros once pending work is resolved", async () => {
    for (const model of [mocks.quoteRequest, mocks.quote, mocks.order, mocks.productionJob]) {
      model.count.mockResolvedValue(0);
    }
    mocks.levels.mockResolvedValue([]);
    expect(Object.values(await getPendingCounts("business"))).toEqual([0, 0, 0, 0]);
  });
});
