export const DASHBOARD_REFRESH_INTERVAL = 60_000;
export const DASHBOARD_REFRESH_PAUSE_EVENT = "nexus:dashboard-refresh-pause";

export function shouldPauseDashboardRefresh(pathname: string) {
  return pathname === "/paginas-nfc/nueva" || /^\/paginas-nfc\/[^/]+\/?$/.test(pathname);
}

type Visibility = Pick<Document, "visibilityState" | "addEventListener" | "removeEventListener">;

export function setDashboardRefreshPaused(paused: boolean) {
  if (typeof document === "undefined") return;
  document.dispatchEvent(new CustomEvent(DASHBOARD_REFRESH_PAUSE_EVENT, { detail: { paused } }));
}

export function startDashboardRefresh(refresh: () => void, page: Visibility) {
  let timer: ReturnType<typeof setInterval> | undefined;
  let paused = false;

  function schedule(refreshNow = false) {
    clearInterval(timer);
    if (paused || page.visibilityState !== "visible") return;
    if (refreshNow) refresh();
    timer = setInterval(refresh, DASHBOARD_REFRESH_INTERVAL);
  }

  function onVisibilityChange() {
    schedule(true);
  }

  function onRefreshPause(event: Event) {
    paused = (event as CustomEvent<{ paused?: boolean }>).detail?.paused === true;
    schedule();
  }

  schedule();
  page.addEventListener("visibilitychange", onVisibilityChange);
  page.addEventListener(DASHBOARD_REFRESH_PAUSE_EVENT, onRefreshPause);
  return () => {
    clearInterval(timer);
    page.removeEventListener("visibilitychange", onVisibilityChange);
    page.removeEventListener(DASHBOARD_REFRESH_PAUSE_EVENT, onRefreshPause);
  };
}
