import type { ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";

export function BackLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="group hidden min-h-11 w-fit items-center gap-2 rounded-xl border border-line bg-surface px-3.5 py-2 text-sm font-semibold text-brand-800 shadow-sm shadow-brand-950/5 transition hover:border-brand-300 hover:bg-brand-50 hover:text-brand-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 motion-reduce:transition-none lg:inline-flex"
    >
      <ArrowLeft
        aria-hidden="true"
        className="size-4 shrink-0 transition-transform motion-safe:group-hover:-translate-x-0.5 motion-reduce:transition-none"
        strokeWidth={2}
      />
      {children}
    </Link>
  );
}
