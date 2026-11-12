import { quoteLabels, requestLabels } from "@/domain/quotes/workflow";

export type InboxTab = "requests" | "quotes" | "closed";

export const inboxStatusLabels = {
  requests: requestLabels,
  quotes: { DRAFT: quoteLabels.DRAFT, SENT: quoteLabels.SENT },
  closed: { ACCEPTED: quoteLabels.ACCEPTED, REJECTED: quoteLabels.REJECTED, EXPIRED: quoteLabels.EXPIRED, SUPERSEDED: "Reemplazada" },
};

export function isClosedQuote(status: string) {
  return Object.hasOwn(inboxStatusLabels.closed, status);
}

export function restoreInboxFilter(tab: unknown, status: unknown): { tab: InboxTab; status: string } | null {
  if (tab !== "requests" && tab !== "quotes" && tab !== "closed") return null;
  const nextTab = tab === "quotes" && typeof status === "string" && isClosedQuote(status) ? "closed" : tab;
  return { tab: nextTab, status: typeof status === "string" && Object.hasOwn(inboxStatusLabels[nextTab], status) ? status : "" };
}
