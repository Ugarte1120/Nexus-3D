export const quoteLabels = {
  DRAFT: "Borrador", SENT: "Enviada", ACCEPTED: "Aceptada", REJECTED: "Rechazada", EXPIRED: "Vencida",
} as const;
export const requestLabels = { NEW: "Nueva", CONTACTED: "Contactada", CONVERTED: "Convertida", CLOSED: "Cerrada" } as const;
export type QuoteStatus = keyof typeof quoteLabels;

export class QuoteWorkflowError extends Error {}

export function normalizeEmail(value: string | null | undefined) {
  return value?.trim().toLowerCase() || null;
}

export function normalizePhone(value: string | null | undefined) {
  const digits = value?.replace(/\D/g, "").replace(/^00/, "");
  return digits || null;
}

type Contact = { name: string; email?: string | null; phone?: string | null };
export function validateContact(contact: Contact) {
  if (!contact.name.trim() || contact.name.length > 140) throw new QuoteWorkflowError("Indica el nombre del cliente (máximo 140 caracteres).");
  if (contact.email && (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact.email) || contact.email.length > 200)) {
    throw new QuoteWorkflowError("Revisa el correo del cliente.");
  }
  if (contact.phone && (!/^[+\d\s().-]+$/.test(contact.phone) || !/^\d{7,15}$/.test(normalizePhone(contact.phone) ?? ""))) {
    throw new QuoteWorkflowError("Revisa el teléfono. Incluye el código de país y de 7 a 15 dígitos.");
  }
  if (!contact.email && !contact.phone) throw new QuoteWorkflowError("Agrega al menos un correo o teléfono de contacto.");
}

export function matchCustomer<T extends { id: string; email: string | null; phone: string | null }>(customers: T[], contact: Omit<Contact, "name">) {
  const email = normalizeEmail(contact.email);
  const phone = normalizePhone(contact.phone);
  const matches = customers.filter(customer =>
    (email && normalizeEmail(customer.email) === email) || (phone && normalizePhone(customer.phone) === phone),
  );
  if (matches.length > 1) {
    throw new QuoteWorkflowError("El correo o teléfono coincide con varios clientes. Revisa los datos o vincula manualmente al cliente correcto antes de aceptar.");
  }
  return matches[0] ?? null;
}

export function assertTransition(from: QuoteStatus, to: QuoteStatus) {
  if (from === to) return;
  const allowed: Record<QuoteStatus, QuoteStatus[]> = {
    DRAFT: ["SENT"], SENT: ["ACCEPTED", "REJECTED", "EXPIRED"], ACCEPTED: [], REJECTED: [], EXPIRED: [],
  };
  if (!allowed[from].includes(to)) throw new QuoteWorkflowError("Ese cambio de estado no está permitido. Primero prepara y marca la cotización como enviada.");
}

export const QUOTE_VALIDITY_DAYS = 5;

function businessDate(value: Date, timezone: string) {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(value);
  const part = (name: string) => parts.find(value => value.type === name)?.value;
  return `${part("year")}-${part("month")}-${part("day")}`;
}

// Date-only values are stored at UTC midnight, but issuance follows the business calendar.
export function quoteValidUntil(issuedAt: Date, timezone = "America/Mexico_City") {
  const date = new Date(`${businessDate(issuedAt, timezone)}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + QUOTE_VALIDITY_DAYS);
  return date;
}

export function assertNotExpired(validUntil: Date | null, now = new Date(), timezone = "America/Mexico_City") {
  const today = businessDate(now, timezone);
  if (validUntil && validUntil.toISOString().slice(0, 10) < today) {
    throw new QuoteWorkflowError("La vigencia de la cotización terminó. Prepara una nueva propuesta antes de enviarla o aceptarla.");
  }
}

export function quoteTotal(items: { quantity: number; unitPrice: number | string }[]) {
  return items.reduce((sum, item) => sum + Math.round(Number(item.unitPrice) * 100) * item.quantity, 0) / 100;
}

export function assertSafeQuoteAmounts(items: { quantity: number; unitPrice: number | string }[]) {
  let total = 0;
  for (const item of items) {
    const cents = Math.round(Number(item.unitPrice) * 100);
    const line = cents * item.quantity;
    total += line;
    if (!Number.isSafeInteger(item.quantity) || item.quantity < 1 || item.quantity > 1000000 || !Number.isSafeInteger(cents) || cents < 0 || !Number.isSafeInteger(line) || !Number.isSafeInteger(total)) {
      throw new QuoteWorkflowError("La cantidad o el total supera el límite permitido para una cotización precisa.");
    }
  }
}
