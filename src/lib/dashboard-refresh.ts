export const DASHBOARD_REFRESH_INTERVAL = 60_000;

type Visibility = Pick<Document, "visibilityState" | "addEventListener" | "removeEventListener">;

export function startDashboardRefresh(refresh: () => void, page: Visibility) {
  let timer: ReturnType<typeof setInterval> | undefined;

  function schedule(refreshNow = false) {
    clearInterval(timer);
    if (page.visibilityState !== "visible") return;
    if (refreshNow) refresh();
    timer = setInterval(refresh, DASHBOARD_REFRESH_INTERVAL);
  }

  function onVisibilityChange() {
    schedule(true);
  }

  schedule();
  page.addEventListener("visibilitychange", onVisibilityChange);
  return () => {
    clearInterval(timer);
    page.removeEventListener("visibilitychange", onVisibilityChange);
  };
}
