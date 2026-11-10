"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { isNavigationItemActive, mobileNavigationItems } from "./navigation";
import { MobileNavigation } from "./mobile-navigation";

export function MobileBottomNavigation() {
  const pathname = usePathname();
  return <nav aria-label="Accesos rápidos" className="mobile-bottom-bar fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 gap-1 border-t border-line bg-surface/95 px-2 pt-2 pb-[max(.5rem,env(safe-area-inset-bottom))] backdrop-blur-xl lg:hidden">
    {mobileNavigationItems.map(item => {
      const active = isNavigationItemActive(pathname, item.href);
      const Icon = item.icon;
      return <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined} className={`flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl text-[11px] font-semibold ${active ? "bg-brand-50 text-brand-800" : "text-muted hover:bg-brand-50"}`}><Icon aria-hidden="true" className="size-5" /><span>{item.label}</span></Link>;
    })}
    <MobileNavigation bottom active={!mobileNavigationItems.some(item => isNavigationItemActive(pathname, item.href))} />
  </nav>;
}
