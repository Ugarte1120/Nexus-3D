import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("../actions", () => ({ submitQuoteAction: vi.fn() }));

import { QuoteInbox } from "./quote-inbox";
import { inboxStatusLabels, isClosedQuote, restoreInboxFilter } from "./quote-inbox-state";

const makeQuote = (status: string) => ({
  id: `quote-${status}`, name: `Cliente ${status}`, contact: "", product: "Producto",
  quantity: 1, date: "11/11/2026", imageUrl: null, status, total: 100,
});
const render = (statuses: string[]) => renderToStaticMarkup(createElement(QuoteInbox, {
  requests: [], quotes: statuses.map(makeQuote), currency: "MXN",
}));

describe("quotation inbox tabs", () => {
  it("keeps only drafts and sent quotes in the active tab and counts closed quotes separately", () => {
    const html = render(["DRAFT", "SENT", "ACCEPTED", "REJECTED", "EXPIRED"]);
    expect(html).toContain("Cotizaciones · 2");
    expect(html).toContain("Cerradas · 3");
    for (const status of ["DRAFT", "SENT"]) expect(html).toContain(`Cliente ${status}`);
    for (const status of ["ACCEPTED", "REJECTED", "EXPIRED"]) expect(html).not.toContain(`Cliente ${status}`);
    expect(html).toContain('value="DRAFT"');
    expect(html).not.toContain('value="ACCEPTED"');
  });

  it("renders closed quotes with quotation links, folios and closed-only filters", () => {
    const html = render(["ACCEPTED", "REJECTED", "EXPIRED"]);
    for (const status of ["ACCEPTED", "REJECTED", "EXPIRED"]) {
      expect(html).toContain(`Cliente ${status}`);
      expect(html).toContain(`href="/cotizaciones/quote-${status}"`);
      expect(html).toContain(`value="${status}"`);
    }
    expect(html).toContain("COT-");
    expect(html).not.toContain("SOL-");
    expect(html).not.toContain('value="DRAFT"');
    expect(html).toMatch(/aria-pressed="true"[^>]*id="tab-closed"/);
  });

  it("classifies terminal states and keeps tab filters disjoint", () => {
    for (const status of ["ACCEPTED", "REJECTED", "EXPIRED", "SUPERSEDED"]) expect(isClosedQuote(status)).toBe(true);
    for (const status of ["DRAFT", "SENT"]) expect(isClosedQuote(status)).toBe(false);
    expect(Object.keys(inboxStatusLabels.quotes)).toEqual(["DRAFT", "SENT"]);
    expect(Object.keys(inboxStatusLabels.closed)).toEqual(["ACCEPTED", "REJECTED", "EXPIRED", "SUPERSEDED"]);
  });
  it("keeps superseded versions out of active opportunities while preserving their detail links", () => {
    expect(render(["SENT", "SUPERSEDED"])).toContain("Cotizaciones · 1");
    const html = render(["SUPERSEDED"]);
    expect(html).toContain("Reemplazada");
    expect(html).toContain('href="/cotizaciones/quote-SUPERSEDED"');
    expect(restoreInboxFilter("quotes", "SUPERSEDED")).toEqual({ tab: "closed", status: "SUPERSEDED" });
  });

  it("migrates old closed-state filters and rejects incompatible saved filters", () => {
    expect(restoreInboxFilter("quotes", "REJECTED")).toEqual({ tab: "closed", status: "REJECTED" });
    expect(restoreInboxFilter("closed", "EXPIRED")).toEqual({ tab: "closed", status: "EXPIRED" });
    expect(restoreInboxFilter("quotes", "SENT")).toEqual({ tab: "quotes", status: "SENT" });
    expect(restoreInboxFilter("closed", "DRAFT")).toEqual({ tab: "closed", status: "" });
    expect(restoreInboxFilter("requests", "ACCEPTED")).toEqual({ tab: "requests", status: "" });
    expect(restoreInboxFilter("invalid", "")).toBeNull();
  });
});
