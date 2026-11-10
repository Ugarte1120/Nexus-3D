"use client";

import { usePathname } from "next/navigation";
import { getNavigationTitle } from "./navigation";

export function CurrentPageTitle() {
  const pathname = usePathname();

  return (
    <div className="hidden min-w-0 flex-1 lg:block">
      <p className="hidden text-sm font-medium text-muted lg:block">Panel de operación</p>
      <h1 className="text-base font-semibold tracking-tight [overflow-wrap:anywhere] lg:text-xl">
        {getNavigationTitle(pathname)}
      </h1>
    </div>
  );
}
