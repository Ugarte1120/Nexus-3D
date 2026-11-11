import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("../sharing-actions", () => ({ prepareQuoteWhatsApp: vi.fn(), revokeQuoteShareLinks: vi.fn() }));
import { WhatsAppActions } from "./whatsapp-actions";

const render = (props = {}) => renderToStaticMarkup(createElement(WhatsAppActions, { quoteId: "quote", phone: "525512345678", disabled: false, closed: false, ...props }));

describe("quotation WhatsApp controls", () => {
  it("shows the WhatsApp icon, send action, expiry and revocation", () => {
    const html = render();
    expect(html).toContain("Enviar cotización");
    expect(html).toContain('<svg aria-hidden="true"');
    expect(html).toContain("30 días");
    expect(html).toContain("Revocar ligas compartidas");
    expect(html.match(/<button[^>]*>/)?.[0]).not.toMatch(/\sdisabled=""/);
  });
  it.each([{ phone: "" }, { phone: "invalid" }, { disabled: true }, { closed: true }])("disables sending for unavailable contact or quotation states", props => {
    expect(render(props).match(/<button[^>]*>/)?.[0]).toMatch(/\sdisabled=""/);
  });
});
