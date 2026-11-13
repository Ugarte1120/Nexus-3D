import { getPrisma } from "@/db/client";
import { requirePrimaryBusiness } from "@/db/primary-business";
import { requireAuthenticatedUser } from "@/lib/auth/require-authenticated-user";
import { createAdminClient } from "@/lib/supabase/admin";
import { IDEA_REFERENCE_BUCKET } from "@/lib/quotes/idea-references";

export async function RequestReferences({ requestId }: { requestId: string }) {
  await requireAuthenticatedUser();
  const business = await requirePrimaryBusiness();
  const request = await getPrisma().quoteRequest.findFirst({ where: { id: requestId, businessId: business.id }, select: { references: { orderBy: { position: "asc" } } } });
  if (!request?.references.length) return null;
  let images: { url: string; position: number }[] = [];
  try {
    const bucket = createAdminClient().storage.from(IDEA_REFERENCE_BUCKET);
    images = await Promise.all(request.references.map(async reference => {
      const { data, error } = await bucket.createSignedUrl(reference.storagePath, 900);
      if (error || !data) throw new Error("Unable to sign reference");
      return { url: data.signedUrl, position: reference.position };
    }));
  } catch { /* Keep the request readable even during a storage outage. */ }
  return <section className="surface-card p-4 sm:p-6"><h3 className="section-title">Referencias de la idea</h3><p className="mt-2 text-xs text-muted">Imágenes privadas del cliente. Los enlaces duran 15 minutos; recarga la vista para renovarlos.</p>{images.length ? <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">{images.map(image => <a key={image.position} href={image.url} target="_blank" rel="noopener noreferrer" className="block rounded-xl border border-line p-2">
    {/* Signed private URLs must not go through the public image optimizer. */}
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img src={image.url} alt={`Referencia ${image.position + 1} de la idea`} className="aspect-square w-full rounded-lg object-contain" /><span className="mt-2 block text-center text-xs font-semibold text-brand-800">Abrir referencia {image.position + 1}</span>
  </a>)}</div> : <p role="status" className="mt-4 text-sm text-muted">No pudimos cargar las referencias. Recarga la vista para intentar nuevamente.</p>}</section>;
}
