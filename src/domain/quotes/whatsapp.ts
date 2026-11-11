import { normalizePhone, QuoteWorkflowError } from "./workflow";

export function whatsappPhone(value: string | null | undefined): string | null {
  const phone = normalizePhone(value);
  return value && /^[+\d\s().-]+$/.test(value) && /^[1-9]\d{6,14}$/.test(phone ?? "") ? phone : null;
}

export function quoteWhatsAppUrl(phone: string | null, name: string | null, business: string, pdfUrl: string) {
  const number = whatsappPhone(phone);
  if (!number) throw new QuoteWorkflowError("Agrega un teléfono válido con código de país antes de enviar por WhatsApp.");
  const message = `Hola${name?.trim() ? `, ${name.trim()}` : ""}. Te compartimos tu cotización de ${business}:\n${pdfUrl}\n\nQuedamos atentos a tus comentarios.`;
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
}
