"use client";

import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import { isNavigationItemActive, navigationItems } from "./navigation";
import type { PendingCounts } from "@/domain/operations/pending-counts";
import { PendingBadge } from "./pending-badge";

type DashboardNavigationProps = {
  variant: "desktop" | "mobile";
  onNavigate?: () => void;
  pendingCounts: PendingCounts;
};

function NavigationPendingIndicator() {
  const { pending } = useLinkStatus();

  return (
    <>
      <span
        aria-hidden="true"
        className={`ml-auto size-1.5 rounded-full bg-current transition-opacity ${
          pending ? "animate-pulse opacity-100" : "opacity-0"
        }`}
      />
      <span className="sr-only">{pending ? "Cargando sección" : null}</span>
    </>
  );
}

export function DashboardNavigation({ variant, onNavigate, pendingCounts }: DashboardNavigationProps) {
  const pathname = usePathname();
  const isDesktop = variant === "desktop";

  return (
    <nav
      aria-label={isDesktop ? "Navegación principal" : "Navegación móvil"}
      className={isDesktop ? "mt-8 space-y-1.5" : "mt-4 space-y-1.5"}
    >
      {navigationItems.map((item) => {
        const active = isNavigationItemActive(pathname, item.href);
        const Icon = item.icon;

        return (
          <Link
            key={item.href}
            href={item.href}
            onNavigate={onNavigate}
            aria-current={active ? "page" : undefined}
            className={`group flex min-h-11 items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium transition-colors ${
              active
                ? "bg-white/12 text-white"
                : "text-sky-100/70 hover:bg-white/8 hover:text-white"
            }`}
          >
            <span
              aria-hidden="true"
              className={`grid size-8 shrink-0 place-items-center rounded-lg transition-colors ${
                active
                  ? "bg-brand-500 text-white"
                  : "bg-white/8 text-sky-100/70 group-hover:bg-white/12"
              }`}
            >
              <Icon aria-hidden="true" className="size-[18px]" strokeWidth={2} />
            </span>
            {item.label}
            <PendingBadge count={pendingCounts[item.href]} />
            <NavigationPendingIndicator />
          </Link>
        );
      })}
    </nav>
  );
}
