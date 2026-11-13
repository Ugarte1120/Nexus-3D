export type OperationsTab = "active" | "closed" | "all";
export type OperationsInboxState = { tab: OperationsTab; query: string; status: string; limit: number; scrollY: number };

export function operationsInboxKey(module: "orders" | "production", businessId: string, userId: string) {
  return `nexus:operations:v1:${encodeURIComponent(businessId)}:${encodeURIComponent(userId)}:${module}`;
}

export function initialOperationsState(tab: OperationsTab): OperationsInboxState {
  return { tab, query: "", status: "", limit: 12, scrollY: 0 };
}

export function restoreOperationsState(raw: string | null, fallback: OperationsTab, labels: Record<string, string>, closed: string[]): OperationsInboxState {
  const initial = initialOperationsState(fallback);
  try {
    const value: unknown = JSON.parse(raw ?? "null");
    if (!value || typeof value !== "object" || !("version" in value) || value.version !== 1) return initial;
    const saved = value as Record<string, unknown>;
    if (saved.tab !== "active" && saved.tab !== "closed" && saved.tab !== "all") return initial;
    const status = typeof saved.status === "string" && Object.hasOwn(labels, saved.status)
      && (saved.tab === "all" || closed.includes(saved.status) === (saved.tab === "closed")) ? saved.status : "";
    return {
      tab: saved.tab,
      query: typeof saved.query === "string" ? saved.query : "",
      status,
      limit: typeof saved.limit === "number" && Number.isSafeInteger(saved.limit) && saved.limit >= 12 && saved.limit % 12 === 0 ? saved.limit : 12,
      scrollY: typeof saved.scrollY === "number" && Number.isFinite(saved.scrollY) && saved.scrollY >= 0 ? saved.scrollY : 0,
    };
  } catch { return initial; }
}

export function serializeOperationsState(state: OperationsInboxState) {
  return JSON.stringify({ version: 1, ...state });
}
