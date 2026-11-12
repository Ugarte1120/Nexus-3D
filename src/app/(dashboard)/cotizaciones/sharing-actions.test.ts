import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { hashQuoteShareToken } from "@/lib/quotes/share-tokens";

const mocks = vi.hoisted(() => ({ admin: vi.fn(), transaction: vi.fn(), find: vi.fn(), create: vi.fn(), remove: vi.fn(), update: vi.fn() }));
vi.mock("@/lib/auth/require-authenticated-user", () => ({ requireAdministrator: mocks.admin }));
vi.mock("@/db/business-transaction", () => ({ withBusinessTransaction: mocks.transaction }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
import { prepareQuoteWhatsApp, revokeQuoteShareLinks } from "./sharing-actions";

const quoteId = "00000000-0000-4000-8000-000000000001";
const quote = () => ({ id: quoteId, issuedAt: new Date(), status: "DRAFT", validUntil: null, contactName: "María", contactPhone: "+52 55 1234 5678", business: { name: "Nexus 3D", timezone: "America/Mexico_City" } });

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("NEXUS_APP_URL", "https://nexus.example.com");
  mocks.admin.mockResolvedValue({ businessId: "business" });
  mocks.transaction.mockImplementation(async (_business, work) => work({ quote: { findFirst: mocks.find, update: mocks.update }, quoteShareLink: { create: mocks.create, deleteMany: mocks.remove } }));
  mocks.find.mockResolvedValue(quote());
});
afterEach(() => vi.unstubAllEnvs());

describe("authenticated quotation sharing", () => {
  it("stores only a hash for an issued PDF in the administrator's business without changing status", async () => {
    const result = await prepareQuoteWhatsApp(quoteId);
    expect("error" in result).toBe(false);
    if ("error" in result) return;
    const message = new URL(result.whatsappUrl).searchParams.get("text")!;
    const pdf = message.match(/https:\/\/[^\s]+/)![0];
    const token = new URL(pdf).pathname.split("/").pop()!;
    expect(mocks.find.mock.calls[0][0].where).toEqual({ id: quoteId, businessId: "business", issuedPdf: { not: null } });
    expect(mocks.create.mock.calls[0][0].data).toEqual({ quoteId, tokenHash: hashQuoteShareToken(token), expiresAt: new Date(result.expiresAt) });
    expect(mocks.update.mock.calls[0][0].data).toEqual({ activity: { create: { label: expect.stringContaining("envío pendiente") } } });
    expect(mocks.remove).not.toHaveBeenCalled();
  });
  it.each([
    [null, "PDF definitivo"],
    [{ ...quote(), issuedAt: null }, "PDF definitivo"],
    [{ ...quote(), status: "REJECTED" }, "cerrada"],
    [{ ...quote(), status: "EXPIRED" }, "cerrada"],
    [{ ...quote(), supersededAt: new Date() }, "reemplazada"],
    [{ ...quote(), validUntil: new Date("2000-01-01") }, "vigencia"],
    [{ ...quote(), contactPhone: null }, "teléfono"],
  ])("does not create links when the quote cannot be shared", async (record, error) => {
    mocks.find.mockResolvedValue(record);
    expect(await prepareQuoteWhatsApp(quoteId)).toEqual({ error: expect.stringContaining(error) });
    expect(mocks.create).not.toHaveBeenCalled();
    expect(mocks.update).not.toHaveBeenCalled();
  });
  it("requires authentication before any transaction", async () => {
    mocks.admin.mockRejectedValue(new Error("Unauthorized"));
    await expect(prepareQuoteWhatsApp(quoteId)).rejects.toThrow("Unauthorized");
    await expect(revokeQuoteShareLinks(quoteId)).rejects.toThrow("Unauthorized");
    expect(mocks.transaction).not.toHaveBeenCalled();
  });
  it("rejects malformed identifiers without querying the database", async () => {
    expect(await prepareQuoteWhatsApp("bad")).toEqual({ error: "Cotización no encontrada." });
    expect(mocks.transaction).not.toHaveBeenCalled();
  });
  it("revokes all links only after checking business ownership", async () => {
    expect(await revokeQuoteShareLinks(quoteId)).toEqual({});
    expect(mocks.find).toHaveBeenCalledWith({ where: { id: quoteId, businessId: "business" }, select: { id: true } });
    expect(mocks.remove).toHaveBeenCalledWith({ where: { quoteId } });
    mocks.find.mockResolvedValue(null);
    mocks.remove.mockClear();
    expect(await revokeQuoteShareLinks(quoteId)).toEqual({ error: "Cotización no encontrada." });
    expect(mocks.remove).not.toHaveBeenCalled();
  });
});
