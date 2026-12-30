import { afterEach, describe, expect, it, vi } from "vitest";
import { DASHBOARD_REFRESH_INTERVAL, DASHBOARD_REFRESH_PAUSE_EVENT, shouldPauseDashboardRefresh, startDashboardRefresh } from "./dashboard-refresh";

class Page extends EventTarget {
  visibilityState: DocumentVisibilityState = "visible";
  show(state: DocumentVisibilityState) {
    this.visibilityState = state;
    this.dispatchEvent(new Event("visibilitychange"));
  }
}

afterEach(() => { vi.useRealTimers(); });

describe("dashboard refresh", () => {
  it("disables refresh on NFC create and edit routes only", () => {
    expect(shouldPauseDashboardRefresh("/paginas-nfc/nueva")).toBe(true);
    expect(shouldPauseDashboardRefresh("/paginas-nfc/13f2c2f3-61d9-4c65-8d0a-812fcbb2c0c4")).toBe(true);
    expect(shouldPauseDashboardRefresh("/paginas-nfc")).toBe(false);
    expect(shouldPauseDashboardRefresh("/cotizaciones")).toBe(false);
  });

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

  it("pauses periodic and visibility refreshes while a form is being edited", () => {
    vi.useFakeTimers();
    const refresh = vi.fn();
    const page = new Page();
    const stop = startDashboardRefresh(refresh, page);
    page.dispatchEvent(new CustomEvent(DASHBOARD_REFRESH_PAUSE_EVENT, { detail: { paused: true } }));
    vi.advanceTimersByTime(DASHBOARD_REFRESH_INTERVAL * 2);
    expect(refresh).not.toHaveBeenCalled();
    page.show("hidden");
    page.show("visible");
    expect(refresh).not.toHaveBeenCalled();

    page.dispatchEvent(new CustomEvent(DASHBOARD_REFRESH_PAUSE_EVENT, { detail: { paused: false } }));
    vi.advanceTimersByTime(DASHBOARD_REFRESH_INTERVAL);
    expect(refresh).toHaveBeenCalledTimes(1);
    stop();
  });
});
