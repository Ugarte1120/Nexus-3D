import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ client: vi.fn(), env: vi.fn(), claims: vi.fn() }));
vi.mock("@supabase/ssr", () => ({ createServerClient: mocks.client }));
vi.mock("./env", () => ({ getSupabasePublicEnv: mocks.env }));
import { updateSession } from "./proxy";

beforeEach(() => {
  vi.resetAllMocks();
  mocks.env.mockReturnValue({ url: "https://auth.example.com", publishableKey: "public-key" });
  mocks.claims.mockResolvedValue({ data: null });
  mocks.client.mockReturnValue({ auth: { getClaims: mocks.claims } });
});

describe("public quotation PDF routing", () => {
  it.each(["/cotizacion/" + "a".repeat(43), "/cotizacion/invalid", "/cotizacion/token/"])("does not require Supabase auth for %s", async path => {
    const response = await updateSession(new NextRequest(`https://nexus.test${path}`));
    expect(response.headers.get("x-middleware-next")).toBe("1");
    expect(mocks.env).not.toHaveBeenCalled();
    expect(mocks.client).not.toHaveBeenCalled();
  });
  it("keeps the existing administrator PDF route authenticated", async () => {
    const response = await updateSession(new NextRequest("https://nexus.test/cotizaciones/quote/pdf"));
    expect(response.status).toBe(401);
    expect(mocks.claims).toHaveBeenCalled();
  });
  it("does not bypass authentication for nested or similar routes", async () => {
    for (const path of ["/cotizacion/token/admin", "/cotizaciones", "/cotizacion-administracion/token"]) {
      const response = await updateSession(new NextRequest(`https://nexus.test${path}`));
      expect(response.status).toBe(307);
      expect(response.headers.get("location")).toBe("https://nexus.test/login");
    }
  });
});
