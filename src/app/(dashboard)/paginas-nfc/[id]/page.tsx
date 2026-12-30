import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { getPrisma } from "@/db/client";
import { requireAdministrator } from "@/lib/auth/require-authenticated-user";
import { nfcPagesBaseUrl, nfcPublicUrl } from "@/lib/nfc/github-pages";
import { NfcProfileForm } from "../nfc-profile-form";
import { RepublishNfcProfileButton } from "../republish-button";
import { DeleteNfcProfileButton } from "../delete-profile-button";

export const metadata: Metadata = { title: "Editar página NFC" };

export default async function EditNfcProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const actor = await requireAdministrator();
  const { id } = await params;
  const profile = await getPrisma().nfcProfile.findFirst({ where: { id, businessId: actor.businessId } });
  if (!profile) notFound();
  return <div className="mx-auto max-w-6xl space-y-7 px-5 py-8 md:px-8 lg:px-10 lg:py-10">
    <Link href="/paginas-nfc" className="inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-muted hover:text-brand-800"><ChevronLeft aria-hidden="true" className="size-4" /> Páginas NFC</Link>
    <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"><div><p className="section-kicker">Editar perfil</p><h2 className="mt-2 text-3xl font-semibold tracking-tight text-ink">{profile.name}</h2><p className="mt-3 max-w-2xl text-sm leading-6 text-muted">Edita tus datos y vuelve a publicar. El enlace corto se mantiene para que la etiqueta NFC siga funcionando.</p></div><RepublishNfcProfileButton profileId={profile.id} url={nfcPublicUrl(profile.slug)} /></header>
    <section className="surface-card p-5 sm:p-7 lg:p-8"><NfcProfileForm pagesBaseUrl={nfcPagesBaseUrl()} initialValues={{ id: profile.id, name: profile.name, slug: profile.slug, tagline: profile.tagline ?? "", whatsapp: profile.whatsapp ?? "", phone: profile.phone ?? "", secondaryPhone: profile.secondaryPhone ?? "", address: profile.address ?? "", imageUrl: profile.imagePath ? nfcPublicUrl(profile.slug) + profile.imagePath : null }} /></section>
    <DeleteNfcProfileButton profileId={profile.id} name={profile.name} />
  </div>;
}
