import { getPrisma } from "@/db/client";
import { shortId } from "@/domain/operations/format";
import { hashQuoteShareToken, validQuoteShareToken } from "@/lib/quotes/share-tokens";

export const runtime = "nodejs";
const headers = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
  "X-Robots-Tag": "noindex, nofollow, noarchive",
};
const unavailable = () => Response.json({ error: "Esta liga no está disponible o ha caducado. Solicita una nueva cotización o liga a Nexus 3D." }, { status: 404, headers });

// Bearer access to one archived final PDF only; never render drafts or mutate state.
export async function GET(request: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!validQuoteShareToken(token)) return unavailable();
  try {
    const link = await getPrisma().quoteShareLink.findFirst({
      where: { tokenHash: hashQuoteShareToken(token), expiresAt: { gt: new Date() }, quote: { issuedAt: { not: null } } },
      select: { quote: { select: { id: true, issuedPdf: true, supersededAt: true } } },
    });
    if (!link?.quote.issuedPdf?.length) return unavailable();
    if (link.quote.supersededAt) return Response.json({ error: "Esta versión de la cotización fue reemplazada. Solicita a Nexus 3D la versión actualizada antes de confirmar." }, { status: 410, headers });
    const disposition = new URL(request.url).searchParams.get("download") === "1" ? "attachment" : "inline";
    return new Response(new Uint8Array(link.quote.issuedPdf), { headers: {
      ...headers, "Content-Type": "application/pdf",
      "Content-Disposition": `${disposition}; filename="COT-${shortId(link.quote.id)}.pdf"`,
    } });
  } catch {
    // Never log the bearer token or the request URL.
    console.error("Shared quote PDF unavailable");
    return Response.json({ error: "No se pudo abrir la cotización. Inténtalo nuevamente." }, { status: 503, headers });
  }
}
