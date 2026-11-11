import { describe, expect, it } from "vitest";
import { assertNotExpired, assertSafeQuoteAmounts, assertTransition, matchCustomer, normalizeEmail, normalizePhone, quoteTotal, quoteValidUntil, validateContact } from "./workflow";

describe("quotation contact matching", () => {
  const customers = [
    { id: "a", email: "  Client@Example.com ", phone: "+52 (55) 1234-5678" },
    { id: "b", email: "second@example.com", phone: "525598765432" },
  ];
  it("normalizes case, whitespace, phone punctuation and international 00 prefixes", () => {
    expect(normalizeEmail(" Client@Example.com ")).toBe("client@example.com");
    expect(normalizePhone("0052 (55) 1234-5678")).toBe("525512345678");
    expect(normalizeEmail(" ")).toBeNull();
    expect(normalizePhone(null)).toBeNull();
  });
  it("reuses a customer matching either normalized channel", () => {
    expect(matchCustomer(customers, { email: "client@example.com" })?.id).toBe("a");
    expect(matchCustomer(customers, { phone: "52 55 1234 5678" })?.id).toBe("a");
    expect(matchCustomer(customers, { email: "client@example.com", phone: "525512345678" })?.id).toBe("a");
  });
  it("does not guess a country code or match missing contact fields", () => {
    expect(matchCustomer(customers, { phone: "5512345678" })).toBeNull();
    expect(matchCustomer(customers, {})).toBeNull();
  });
  it("requires review when email and phone identify different people", () => {
    expect(() => matchCustomer(customers, { email: "client@example.com", phone: "525598765432" })).toThrow("varios clientes");
  });
  it("requires review for preexisting duplicates even on one channel", () => {
    expect(() => matchCustomer([...customers, { id: "c", email: "CLIENT@example.com", phone: null }], { email: "client@example.com" })).toThrow("varios clientes");
  });
  it("validates contact without requiring both email and phone", () => {
    expect(() => validateContact({ name: "Customer", phone: "+52 55 1234 5678" })).not.toThrow();
    expect(() => validateContact({ name: "Customer", email: "client@example.com" })).not.toThrow();
    expect(() => validateContact({ name: "Customer" })).toThrow("al menos");
    expect(() => validateContact({ name: "Customer", email: "broken" })).toThrow("correo");
    expect(() => validateContact({ name: "Customer", phone: "call 1234567" })).toThrow("teléfono");
  });
});

describe("quote lifecycle", () => {
  it.each([
    ["2026-11-12T02:00:00Z", "America/Mexico_City", "2026-11-16"],
    ["2026-11-12T07:00:00Z", "America/Mexico_City", "2026-11-17"],
    ["2026-12-29T18:00:00Z", "America/Mexico_City", "2027-01-03"],
    ["2028-02-25T18:00:00Z", "America/Mexico_City", "2028-03-01"],
    ["2026-03-06T18:00:00Z", "America/New_York", "2026-03-11"],
  ])("assigns five calendar days from %s in %s", (issuedAt, timezone, expected) => {
    expect(quoteValidUntil(new Date(issuedAt), timezone).toISOString()).toBe(`${expected}T00:00:00.000Z`);
  });
  it("keeps the quote valid through its expiry date in the business timezone", () => {
    const until = quoteValidUntil(new Date("2026-11-11T18:00:00Z"));
    expect(() => assertNotExpired(until, new Date("2026-11-17T05:59:59Z"))).not.toThrow();
    expect(() => assertNotExpired(until, new Date("2026-11-17T06:00:00Z"))).toThrow("vigencia");
  });
  it("requires sending before customer acceptance and locks terminal states", () => {
    expect(() => assertTransition("DRAFT", "ACCEPTED")).toThrow("no está permitido");
    expect(() => assertTransition("DRAFT", "SENT")).not.toThrow();
    expect(() => assertTransition("SENT", "ACCEPTED")).not.toThrow();
    expect(() => assertTransition("ACCEPTED", "DRAFT")).toThrow();
    expect(() => assertTransition("REJECTED", "SENT")).toThrow();
    expect(() => assertTransition("ACCEPTED", "ACCEPTED")).not.toThrow();
  });
  it("uses the business date rather than prematurely expiring at midnight UTC", () => {
    const valid = new Date("2026-11-11T00:00:00Z");
    expect(() => assertNotExpired(valid, new Date("2026-11-12T02:00:00Z"), "America/Mexico_City")).not.toThrow();
    expect(() => assertNotExpired(valid, new Date("2026-11-12T07:00:00Z"), "America/Mexico_City")).toThrow("vigencia");
    expect(() => assertNotExpired(null)).not.toThrow();
  });
  it("sums monetary values in cents", () => {
    expect(quoteTotal([{ quantity: 3, unitPrice: "0.10" }, { quantity: 1, unitPrice: "0.20" }])).toBe(0.5);
  });
  it("rejects amounts that would lose cent precision or overflow quantities", () => {
    expect(() => assertSafeQuoteAmounts([{ quantity: 1000000, unitPrice: "9999999999.99" }])).toThrow("precisa");
    expect(() => assertSafeQuoteAmounts([{ quantity: 1000001, unitPrice: "1" }])).toThrow();
    expect(() => assertSafeQuoteAmounts([{ quantity: 3, unitPrice: "125.50" }])).not.toThrow();
  });
});
