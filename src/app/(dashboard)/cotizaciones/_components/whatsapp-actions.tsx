"use client";

import { useState } from "react";
import { whatsappPhone } from "@/domain/quotes/whatsapp";
import { prepareQuoteWhatsApp, revokeQuoteShareLinks } from "../sharing-actions";

export function WhatsAppActions({ quoteId, phone, disabled, closed }: { quoteId: string; phone: string; disabled: boolean; closed: boolean }) {
  const [pending, setPending] = useState(false);
  const [feedback, setFeedback] = useState<{ error?: string; message?: string }>({});
  const [prepared, setPrepared] = useState<{ whatsappUrl: string; expiresAt: string } | null>(null);
  const validPhone = Boolean(whatsappPhone(phone));

  async function send() {
    // Reserve the tab during the click so async preparation is not popup-blocked.
    const tab = window.open("about:blank", "_blank");
    if (tab) tab.opener = null;
    setPending(true);
    setFeedback({});
    try {
      const result = await prepareQuoteWhatsApp(quoteId);
      if ("error" in result) {
        tab?.close();
        setFeedback({ error: result.error });
        return;
      }
      setPrepared(result);
      if (tab && !tab.closed) tab.location.href = result.whatsappUrl;
      setFeedback({ message: "Revisa el mensaje en WhatsApp y presiona Enviar. Después confirma «Marcar como enviada» si corresponde." });
    } catch {
      tab?.close();
      setFeedback({ error: "No se pudo abrir WhatsApp. Revisa tu sesión e inténtalo nuevamente." });
    } finally {
      setPending(false);
    }
  }

  async function revoke() {
    if (!window.confirm("¿Revocar todas las ligas de esta cotización? Las ligas compartidas dejarán de funcionar; los archivos ya descargados no se eliminan.")) return;
    setPending(true);
    setFeedback({});
    try {
      const result = await revokeQuoteShareLinks(quoteId);
      if (result.error) setFeedback({ error: result.error });
      else {
        setPrepared(null);
        setFeedback({ message: "Ligas revocadas. Puedes generar una nueva al enviar otra vez." });
      }
    } catch {
      setFeedback({ error: "No se pudieron revocar las ligas. Revisa tu sesión e inténtalo nuevamente." });
    } finally {
      setPending(false);
    }
  }

  return <div className="space-y-3 border-t border-line pt-4">
    <button type="button" onClick={send} disabled={disabled || pending || !validPhone || closed} className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#128c4a] px-4 py-3 text-sm font-bold text-white transition hover:bg-[#0d703b] disabled:cursor-not-allowed disabled:opacity-50">
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor" className="size-5 shrink-0"><path d="M20.52 3.48A11.9 11.9 0 0 0 12.05 0C5.47 0 .12 5.35.12 11.93c0 2.1.55 4.15 1.6 5.96L.02 24l6.25-1.64a11.9 11.9 0 0 0 5.77 1.47h.01c6.58 0 11.93-5.35 11.93-11.93 0-3.19-1.24-6.18-3.46-8.42ZM12.05 21.8a9.87 9.87 0 0 1-5.03-1.38l-.36-.21-3.71.97.99-3.62-.23-.37a9.87 9.87 0 0 1-1.52-5.26c0-5.46 4.45-9.91 9.92-9.91a9.85 9.85 0 0 1 7 2.9 9.85 9.85 0 0 1 2.9 7c0 5.46-4.45 9.91-9.96 9.88Zm5.44-7.42c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.39-1.47-.88-.78-1.47-1.75-1.64-2.05-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.18.2-.3.3-.5.1-.2.05-.37-.03-.52-.07-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.8.37-.27.3-1.04 1.02-1.04 2.49s1.07 2.89 1.22 3.09c.15.2 2.1 3.2 5.08 4.49.71.31 1.27.5 1.7.63.71.22 1.36.19 1.87.12.57-.09 1.76-.72 2.01-1.42.25-.7.25-1.3.17-1.42-.07-.13-.27-.2-.57-.35Z" /></svg>
      {pending ? "Procesando…" : "Enviar cotización"}
    </button>
    <p className="text-xs leading-5 text-muted">{closed ? "Esta cotización está cerrada; prepara una nueva propuesta para enviarla." : !validPhone ? "Se necesita un teléfono válido con código de país para abrir el chat del cliente." : "Abre el chat del cliente con un mensaje y una liga al PDF definitivo. La liga caduca en 30 días; quien la tenga podrá consultar el documento."}</p>
    {prepared && <div className="space-y-1 text-xs leading-5"><a href={prepared.whatsappUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center font-semibold text-brand-700 underline">Abrir WhatsApp nuevamente</a><p className="text-muted">Si no se abrió una ventana, usa la liga anterior. Acceso al PDF hasta el {new Date(prepared.expiresAt).toLocaleDateString("es-MX")}.</p></div>}
    <button type="button" onClick={revoke} disabled={disabled || pending} className="min-h-11 text-xs font-semibold text-muted underline disabled:opacity-50">Revocar ligas compartidas</button>
    {feedback.error && <p role="alert" className="text-xs leading-5 text-red-600">{feedback.error}</p>}
    {feedback.message && <p role="status" className="text-xs leading-5 text-muted">{feedback.message}</p>}
  </div>;
}
