"use client";

import { useEffect, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { setDashboardRefreshPaused, shouldPauseDashboardRefresh, startDashboardRefresh } from "@/lib/dashboard-refresh";

export function DashboardRefresh() {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    const editingNfcProfile = shouldPauseDashboardRefresh(pathname);
    setDashboardRefreshPaused(editingNfcProfile);
    if (editingNfcProfile) return;
    if (pending) return;
    return startDashboardRefresh(() => startTransition(() => router.refresh()), document);
  }, [pathname, router, pending, startTransition]);

  return null;
}
