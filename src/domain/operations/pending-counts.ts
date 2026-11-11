export type PendingCounts = Record<string, number>;

export function hiddenPendingCount(counts: PendingCounts, visiblePaths: readonly string[]) {
  return Object.entries(counts).reduce(
    (total, [path, count]) => total + (visiblePaths.includes(path) ? 0 : count),
    0,
  );
}
