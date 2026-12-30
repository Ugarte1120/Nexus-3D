import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, ContactRound, Plus, Radio, Settings2 } from "lucide-react";
import { getPrisma } from "@/db/client";
import { requireAdministrator } from "@/lib/auth/require-authenticated-user";
import { nfcPagesBaseUrl, nfcPublicUrl } from "@/lib/nfc/github-pages";
import { ClearNfcDraftsAfterPublish } from "./clear-drafts-after-publish";
import { CopyNfcLinkButton } from "./copy-link-button";

export const metadata: Metadata = { title: "Páginas NFC" };

export default async function NfcProfilesPage({ searchParams }: { searchParams: Promise<{ publicado?: string; eliminado?: string }> }) {
  const actor = await requireAdministrator();
  const { publicado, eliminado } = await searchParams;
  const profiles = await getPrisma().nfcProfile.findMany({ where: { businessId: actor.businessId }, orderBy: { createdAt: "desc" } });
  const configured = Boolean(process.env.NFC_GITHUB_TOKEN);
  const baseUrl = nfcPagesBaseUrl();

  return <div className="mx-auto max-w-7xl space-y-8 px-5 py-8 md:px-8 lg:px-10 lg:py-10">
    <ClearNfcDraftsAfterPublish published={Boolean(publicado || eliminado)} />
    <header className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
      <div><p className="section-kicker">Contacto rápido</p><h2 className="mt-2 text-3xl font-semibold tracking-tight text-ink">Páginas NFC</h2><p className="mt-3 max-w-2xl text-sm leading-6 text-muted">Crea tarjetas digitales bonitas para acercar tu negocio a tus clientes. Publica una vez y programa su enlace en una etiqueta NFC.</p></div>
      <Link href="/paginas-nfc/nueva" className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-brand-700 px-5 text-sm font-bold text-white transition hover:bg-brand-800"><Plus aria-hidden="true" className="size-4" /> Crear página NFC</Link>
    </header>

    {!configured && <section role="status" className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm leading-6 text-amber-950"><div className="flex gap-3"><Settings2 aria-hidden="true" className="mt-0.5 size-5 shrink-0" /><div><p className="font-bold">Falta conectar GitHub Pages</p><p className="mt-1">Configura <code className="rounded bg-amber-100 px-1.5 py-0.5">NFC_GITHUB_TOKEN</code> como variable secreta del servidor en Vercel para publicar las páginas. Consulta <code>docs/nfc-pages.md</code> para crear el token con permisos limitados.</p></div></div></section>}
    {publicado && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">La página “{publicado}” quedó publicada. Ya puedes programar su URL en una etiqueta NFC.</p>}
    {eliminado && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">Se eliminó “{eliminado}” de Nexus y se retiró su publicación. GitHub Pages puede tardar un momento en reflejarlo.</p>}

    {profiles.length ? <section aria-label="Páginas NFC creadas" className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {profiles.map(profile => <article key={profile.id} className="surface-card overflow-hidden">
        <div className="flex items-start gap-4 p-5">
          {profile.imagePath ? <span role="img" aria-label={`Imagen de ${profile.name}`} className="size-14 shrink-0 rounded-2xl bg-cover bg-center" style={{ backgroundImage: `url("${(nfcPublicUrl(profile.slug) + profile.imagePath).replaceAll('"', "%22")}")` }} /> : <span aria-hidden="true" className="grid size-14 shrink-0 place-items-center rounded-2xl bg-brand-50 text-brand-700"><ContactRound className="size-6" /></span>}
          <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><h3 className="truncate font-semibold text-ink">{profile.name}</h3><span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${profile.publishedAt ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-800"}`}>{profile.publishedAt ? "Publicado" : "Pendiente"}</span></div><p className="mt-1 truncate text-sm text-muted">{profile.tagline || "Página de contacto"}</p></div>
        </div>
        <div className="border-t border-line px-5 py-4"><p className="text-[11px] font-semibold uppercase tracking-wide text-muted">Enlace NFC</p><a href={nfcPublicUrl(profile.slug)} target="_blank" rel="noreferrer" className="mt-1 inline-flex max-w-full items-center gap-1 break-all text-xs font-medium text-brand-800 hover:underline">{nfcPublicUrl(profile.slug)}<ArrowUpRight aria-hidden="true" className="size-3.5 shrink-0" /></a><div className="mt-3 flex flex-wrap items-center justify-between gap-3"><CopyNfcLinkButton url={nfcPublicUrl(profile.slug)} /><Link href={`/paginas-nfc/${profile.id}`} className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-line px-3 text-xs font-semibold text-ink hover:bg-canvas"><Settings2 aria-hidden="true" className="size-3.5" /> Editar</Link></div><p className="mt-2 text-xs text-muted">{profile.publishedAt ? `Publicado ${profile.publishedAt.toLocaleDateString("es-MX")}` : "Aún no publicado"}</p></div>
      </article>)}
    </section> : <section className="surface-card grid justify-items-center px-6 py-14 text-center"><span className="grid size-14 place-items-center rounded-2xl bg-brand-50 text-brand-700"><Radio aria-hidden="true" className="size-7" /></span><h3 className="mt-4 text-lg font-semibold text-ink">Tu primer enlace NFC empieza aquí</h3><p className="mt-2 max-w-md text-sm leading-6 text-muted">Crea una página de contacto y publícala gratis con GitHub Pages. Después graba el enlace en tu etiqueta.</p><Link href="/paginas-nfc/nueva" className="mt-5 inline-flex min-h-11 items-center justify-center rounded-xl bg-brand-700 px-5 text-sm font-semibold text-white hover:bg-brand-800">Crear mi primera página</Link></section>}

    <section className="grid gap-3 rounded-2xl border border-brand-100 bg-brand-50 p-5 sm:grid-cols-3">
      {[{ step: "01", title: "Diseña", body: "Agrega tus datos y revisa la vista previa móvil." }, { step: "02", title: "Publica", body: "Nexus genera el HTML y lo publica en GitHub Pages." }, { step: "03", title: "Programa el NFC", body: "Graba el enlace HTTPS en tu etiqueta NFC." }].map(item => <div key={item.step} className="flex gap-3"><span className="text-xs font-black text-brand-600">{item.step}</span><div><p className="text-sm font-bold text-brand-950">{item.title}</p><p className="mt-1 text-xs leading-5 text-brand-800">{item.body}</p></div></div>)}
    </section>
    <p className="text-center text-xs text-muted">Las páginas NFC son públicas. Cualquier persona con el enlace puede ver los datos que publiques.</p>
    <span className="sr-only">Base de páginas: {baseUrl}</span>
  </div>;
}
