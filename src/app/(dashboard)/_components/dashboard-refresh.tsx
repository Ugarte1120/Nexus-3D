"use client";

import { useEffect, useTransition } from "react";
import { useRouter } from "next/navigation";
import { startDashboardRefresh } from "@/lib/dashboard-refresh";

export function DashboardRefresh() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    if (pending) return;
    return startDashboardRefresh(() => startTransition(() => router.refresh()), document);
  }, [router, pending, startTransition]);

  return null;
}
