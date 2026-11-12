import { beforeEach, describe, expect, it, vi } from "vitest";
import { hashQuoteShareToken } from "@/lib/quotes/share-tokens";

const mocks = vi.hoisted(() => ({ find: vi.fn() }));
vi.mock("@/db/client", () => ({ getPrisma: () => ({ quoteShareLink: { findFirst: mocks.find } }) }));
import { GET } from "./route";

const token = "a".repeat(43);
const request = (query = "") => new Request(`https://nexus.test/cotizacion/${token}${query}`);
const context = (value = token) => ({ params: Promise.resolve({ token: value }) });

beforeEach(() => {
  vi.resetAllMocks();
  mocks.find.mockResolvedValue({ quote: { id: "00000000-0000-4000-8000-000000000001", issuedPdf: new Uint8Array(Buffer.from("%PDF-final")) } });
});

describe("public shared quotation PDF contract", () => {
  it("serves only the archived PDF without authentication or rendering a new document", async () => {
    const response = await GET(request(), context());
    expect(response.status).toBe(200);
    expect(await response.text()).toBe("%PDF-final");
    expect(response.headers.get("content-type")).toBe("application/pdf");
    expect(response.headers.get("content-disposition")).toContain("inline");
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(response.headers.get("referrer-policy")).toBe("no-referrer");
    expect(response.headers.get("x-robots-tag")).toContain("noindex");
    expect(mocks.find).toHaveBeenCalledWith({ where: { tokenHash: hashQuoteShareToken(token), expiresAt: { gt: expect.any(Date) }, quote: { issuedAt: { not: null } } }, select: { quote: { select: { id: true, issuedPdf: true, supersededAt: true } } } });
  });
  it("allows downloading with the quotation filename", async () => {
    const response = await GET(request("?download=1"), context());
    expect(response.headers.get("content-disposition")).toMatch(/^attachment; filename="COT-.*\.pdf"$/);
  });
  it("warns clients that an old shared version was replaced instead of silently serving it as current", async () => {
    mocks.find.mockResolvedValue({ quote: { id: "old", issuedPdf: new Uint8Array([1]), supersededAt: new Date() } });
    const response = await GET(request(), context());
    expect(response.status).toBe(410);
    expect(await response.json()).toEqual({ error: expect.stringContaining("reemplazada") });
    expect(response.headers.get("cache-control")).toBe("private, no-store");
  });
  it("rejects malformed tokens before accessing the database", async () => {
    expect((await GET(request(), context("bad"))).status).toBe(404);
    expect(mocks.find).not.toHaveBeenCalled();
  });
  it.each([null, { quote: { issuedPdf: null } }, { quote: { issuedPdf: new Uint8Array() } }])("returns the same 404 for unavailable, expired, revoked or missing documents", async link => {
    mocks.find.mockResolvedValue(link);
    const response = await GET(request(), context());
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: expect.stringContaining("no está disponible o ha caducado") });
  });
  it("returns a retryable error without leaking the token", async () => {
    mocks.find.mockRejectedValue(new Error(`database error ${token}`));
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const response = await GET(request(), context());
    expect(response.status).toBe(503);
    expect(await response.text()).not.toContain(token);
    expect(log).toHaveBeenCalledWith("Shared quote PDF unavailable");
  });
});
