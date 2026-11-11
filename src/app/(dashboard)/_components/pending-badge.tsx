export function PendingBadge({ count = 0 }: { count?: number }) {
  if (count <= 0) return null;

  return <span className={`inline-flex shrink-0 items-center justify-center rounded-full bg-danger-solid text-[11px] font-bold leading-none text-white ${count < 10 ? "size-5" : "h-5 min-w-5 px-1.5"}`}>
    <span aria-hidden="true">{count > 99 ? "99+" : count}</span>
    <span className="sr-only">{count} {count === 1 ? "pendiente" : "pendientes"}</span>
  </span>;
}
