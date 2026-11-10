import type { ReactNode } from "react";

export function FormField({ label, children, className = "" }: { label: string; children?: ReactNode; className?: string }) {
  return <label className={`block min-w-0 text-sm font-semibold ${className}`}><span className="mb-2 block">{label}</span>{children}</label>;
}
