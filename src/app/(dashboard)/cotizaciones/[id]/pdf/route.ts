import { getCurrentAccount } from "@/lib/auth/current-account";
import { getPrisma } from "@/db/client";
import { getQuoteDetail } from "@/lib/quotes/queries";
import { renderQuotePdf } from "@/lib/quotes/pdf";
import { QuoteWorkflowError } from "@/domain/quotes/workflow";
import { shortId } from "@/domain/operations/format";

export const runtime = "nodejs";
const privateHeaders = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };

// GET: authenticated business-scoped PDF; no mutations, no automatic SENT state.
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const account = await getCurrentAccount();
  if (!account) return Response.json({ error: "Inicia sesión para consultar la cotización." }, { status: 401, headers: privateHeaders });
  const { id } = await params;
  if (!/^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i.test(id)) return Response.json({ error: "Cotización no encontrada." }, { status: 404, headers: privateHeaders });
  const quote = await getQuoteDetail(id, account.profile.businessId);
  if (!quote) return Response.json({ error: "Cotización no encontrada." }, { status: 404, headers: privateHeaders });
  try {
    const saved = quote.issuedAt ? await getPrisma().quote.findFirst({ where: { id, businessId: account.profile.businessId }, select: { issuedPdf: true } }) : null;
    const bytes = saved?.issuedPdf ?? await renderQuotePdf(quote);
    const disposition = new URL(request.url).searchParams.get("download") === "1" ? "attachment" : "inline";
    return new Response(new Uint8Array(bytes), { headers: { ...privateHeaders, "Content-Type": "application/pdf", "Content-Disposition": `${disposition}; filename="COT-${shortId(id)}${saved?.issuedPdf ? "" : "-borrador"}.pdf"` } });
  } catch (error) {
    if (error instanceof QuoteWorkflowError) return Response.json({ error: error.message }, { status: 422, headers: privateHeaders });
    console.error("Quote PDF generation failed", error);
    return Response.json({ error: "No se pudo generar el PDF. Inténtalo nuevamente." }, { status: 500, headers: privateHeaders });
  }
}
