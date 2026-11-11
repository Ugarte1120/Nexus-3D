import { afterEach, describe, expect, it, vi } from "vitest";
import { DASHBOARD_REFRESH_INTERVAL, startDashboardRefresh } from "./dashboard-refresh";

class Page extends EventTarget {
  visibilityState: DocumentVisibilityState = "visible";
  show(state: DocumentVisibilityState) {
    this.visibilityState = state;
    this.dispatchEvent(new Event("visibilitychange"));
  }
}

afterEach(() => { vi.useRealTimers(); });

describe("dashboard refresh", () => {
  it("refreshes every 60 seconds and cleans up on unmount", () => {
    vi.useFakeTimers();
    const refresh = vi.fn();
    const page = new Page();
    const stop = startDashboardRefresh(refresh, page);
    vi.advanceTimersByTime(DASHBOARD_REFRESH_INTERVAL - 1);
    expect(refresh).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(refresh).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(DASHBOARD_REFRESH_INTERVAL);
    expect(refresh).toHaveBeenCalledTimes(2);
    stop();
    page.show("visible");
    vi.advanceTimersByTime(DASHBOARD_REFRESH_INTERVAL);
    expect(refresh).toHaveBeenCalledTimes(2);
  });

  it("pauses in the background and refreshes immediately on return without duplicate timers", () => {
    vi.useFakeTimers();
    const refresh = vi.fn();
    const page = new Page();
    page.show("hidden");
    const stop = startDashboardRefresh(refresh, page);
    vi.advanceTimersByTime(120_000);
    expect(refresh).not.toHaveBeenCalled();
    page.show("visible");
    expect(refresh).toHaveBeenCalledTimes(1);
    page.show("hidden");
    vi.advanceTimersByTime(120_000);
    expect(refresh).toHaveBeenCalledTimes(1);
    page.show("visible");
    vi.advanceTimersByTime(60_000);
    expect(refresh).toHaveBeenCalledTimes(3);
    stop();
    expect(vi.getTimerCount()).toBe(0);
  });
});
