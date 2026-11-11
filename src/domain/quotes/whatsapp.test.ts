import { describe, expect, it } from "vitest";
import { quoteWhatsAppUrl, whatsappPhone } from "./whatsapp";

describe("WhatsApp quotation messages", () => {
  it("uses the customer's international number and the actual PDF URL", () => {
    const pdf = "https://nexus.example.com/cotizacion/token";
    const url = new URL(quoteWhatsAppUrl("+52 (55) 1234-5678", "María & José", "Nexus 3D", pdf));
    expect(url.origin + url.pathname).toBe("https://wa.me/525512345678");
    expect(url.searchParams.get("text")).toBe(`Hola, María & José. Te compartimos tu cotización de Nexus 3D:\n${pdf}\n\nQuedamos atentos a tus comentarios.`);
    expect(url.searchParams.get("text")).not.toContain("[enlace seguro]");
  });
  it("normalizes the international 00 prefix without guessing a country code", () => {
    expect(whatsappPhone("0052 55 1234 5678")).toBe("525512345678");
    expect(whatsappPhone("5512345678")).toBe("5512345678");
  });
  it.each([null, "", "123", "0001234567", "abc525512345678", "525512345678 ext 1", "1234567890123456"])("rejects invalid phone %s", phone => {
    expect(whatsappPhone(phone)).toBeNull();
    expect(() => quoteWhatsAppUrl(phone, "Client", "Nexus", "https://nexus.test/pdf")).toThrow("código de país");
  });
});
