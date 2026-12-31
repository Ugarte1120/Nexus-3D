import { describe, expect, it } from "vitest";
import { googleMapsCoordinatePinUrl, googleMapsShareUrl, normalizeNfcPhone, renderNfcHtml, resolveNfcSlug, sanitizeNfcPhoneInput, slugifyNfcName } from "./profile";

describe("NFC profile helpers", () => {
  it("creates readable stable slugs from Spanish names", () => {
    expect(slugifyNfcName("Mi Negocio: Café & Diseño")).toBe("mi-negocio-cafe-diseno");
    expect(resolveNfcSlug("Mi Negocio: Café & Diseño", "")).toBe("mi-negocio-cafe-diseno");
    expect(resolveNfcSlug("Nombre nuevo", "slug-personalizado")).toBe("slug-personalizado");
  });

  it("normalizes contact numbers and rejects short values", () => {
    expect(normalizeNfcPhone("+52 (55) 1234-5678", "whatsapp")).toBe("525512345678");
    expect(normalizeNfcPhone("+1 555 0100", "phone")).toBe("+15550100");
    expect(normalizeNfcPhone("123", "phone")).toBeNull();
  });

  it("filters phone fields to digits and an optional leading plus", () => {
    expect(sanitizeNfcPhoneInput("+52 abc (55) 1234-5678")).toBe("+525512345678");
    expect(sanitizeNfcPhoneInput("12+3xyz")).toBe("123");
  });

  it("renders escaped mobile-first contact links and optional sections", () => {
    const html = renderNfcHtml({
      name: "Taller <Nexus>",
      tagline: "Diseño & fabricación",
      whatsapp: "525512345678",
      phone: "+525512345678",
      secondaryPhone: "+525599887766",
      address: "Av. Reforma 1, CDMX",
      imageUrl: "https://ugarte1120.github.io/Nexus-3D/nfc/taller/card.webp",
    });
    expect(html).toContain("Taller &lt;Nexus&gt;");
    expect(html).toContain('href="https://wa.me/525512345678"');
    expect(html).toContain('href="tel:+525512345678"');
    expect(html).toContain('href="tel:+525599887766"');
    expect(html).toContain("Teléfono adicional");
    expect(html).toContain("google.com/maps/search/");
    expect(html).toContain("viewport-fit=cover");
    expect(html).toContain("card.webp");
    expect(html).toContain(".footer span{color:#006c9e");
    expect(html).not.toContain("Taller <Nexus>");
  });

  it("rejects non-HTTPS image URLs", () => {
    expect(renderNfcHtml({ name: "Nexus", imageUrl: "javascript:alert(1)" })).not.toContain("javascript:");
  });

  it("accepts Google Maps shared links and uses them directly for directions", () => {
    const shared = "https://maps.app.goo.gl/abc123";
    expect(googleMapsShareUrl(shared)).toBe(shared);
    const html = renderNfcHtml({ name: "Nexus", address: shared });
    expect(html).toContain(`href="${shared}"`);
    expect(html).toContain("Ubicación compartida de Google Maps");
  });

  it("rejects unsafe or unrelated address links", () => {
    expect(googleMapsShareUrl("http://maps.app.goo.gl/abc")).toBeNull();
    expect(googleMapsShareUrl("https://maps.app.goo.gl.evil.test/abc")).toBeNull();
    expect(googleMapsShareUrl("https://example.com/address")).toBeNull();
  });

  it("turns a Google Maps map-center link into a coordinate pin search", () => {
    const mapCenter = "https://www.google.com/maps/place//@20.0391539,-99.3347149,17.5z/data=!18m1!1e1";
    expect(googleMapsCoordinatePinUrl(mapCenter)).toBe("https://www.google.com/maps/search/?api=1&query=20.0391539%2C-99.3347149");
    const html = renderNfcHtml({ name: "Nexus", address: mapCenter, mapUrl: googleMapsCoordinatePinUrl(mapCenter) });
    expect(html).toContain('href="https://www.google.com/maps/search/?api=1&amp;query=20.0391539%2C-99.3347149"');
  });

  it("keeps a place-specific Maps link instead of replacing it with its viewport center", () => {
    const place = "https://www.google.com/maps/place/Parque/@20.0391539,-99.3347149,17z/data=!3m1!1e3";
    expect(googleMapsCoordinatePinUrl(place)).toBeNull();
  });
});
