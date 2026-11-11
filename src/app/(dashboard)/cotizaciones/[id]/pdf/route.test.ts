import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ account: vi.fn(), detail: vi.fn(), render: vi.fn(), find: vi.fn() }));
vi.mock("@/lib/auth/current-account", () => ({ getCurrentAccount: mocks.account }));
vi.mock("@/db/client", () => ({ getPrisma: () => ({ quote: { findFirst: mocks.find } }) }));
vi.mock("@/lib/quotes/queries", () => ({ getQuoteDetail: mocks.detail }));
vi.mock("@/lib/quotes/pdf", () => ({ renderQuotePdf: mocks.render }));

import { GET } from "./route";
import { QuoteWorkflowError } from "@/domain/quotes/workflow";
const id = "00000000-0000-4000-8000-000000000001";
const request = (query = "") => new Request(`https://nexus.test/cotizaciones/${id}/pdf${query}`);
const context = () => ({ params: Promise.resolve({ id }) });

beforeEach(() => {
  vi.resetAllMocks();
  mocks.account.mockResolvedValue({ profile: { businessId: "business" } });
  mocks.detail.mockResolvedValue({ id, status: "DRAFT", issuedAt: null });
  mocks.render.mockResolvedValue(Buffer.from("%PDF-draft"));
});

describe("private quotation PDF contract", () => {
  it("returns JSON 401 without accessing quotes when unauthenticated", async () => {
    mocks.account.mockResolvedValue(null);
    const response = await GET(request(), context());
    expect(response.status).toBe(401);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(mocks.detail).not.toHaveBeenCalled();
  });
  it("returns 404 for malformed IDs and quotations outside the business", async () => {
    expect((await GET(request(), { params: Promise.resolve({ id: "bad" }) })).status).toBe(404);
    mocks.detail.mockResolvedValue(null);
    expect((await GET(request(), context())).status).toBe(404);
    expect(mocks.detail).toHaveBeenCalledWith(id, "business");
  });
  it("previews draft PDFs without archiving or mutating status", async () => {
    const response = await GET(request(), context());
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("application/pdf");
    expect(response.headers.get("content-disposition")).toContain("inline");
    expect(response.headers.get("content-disposition")).toContain("borrador.pdf");
    expect(await response.text()).toBe("%PDF-draft");
    expect(mocks.find).not.toHaveBeenCalled();
  });
  it("downloads the exact archived bytes without regenerating current product data", async () => {
    mocks.detail.mockResolvedValue({ id, issuedAt: new Date() });
    mocks.find.mockResolvedValue({ issuedPdf: new Uint8Array(Buffer.from("%PDF-frozen-photo-and-prices")) });
    const response = await GET(request("?download=1"), context());
    expect(response.headers.get("content-disposition")).toContain("attachment");
    expect(await response.text()).toBe("%PDF-frozen-photo-and-prices");
    expect(mocks.render).not.toHaveBeenCalled();
    expect(mocks.find.mock.calls[0][0].where).toEqual({ id, businessId: "business" });
  });
  it("returns a readable 422 when product imagery cannot be processed", async () => {
    mocks.render.mockRejectedValue(new QuoteWorkflowError("Revisa la imagen del producto."));
    const response = await GET(request(), context());
    expect(response.status).toBe(422);
    expect(await response.json()).toEqual({ error: "Revisa la imagen del producto." });
  });
});
