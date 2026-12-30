import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { requireAdministrator } from "@/lib/auth/require-authenticated-user";
import { nfcPagesBaseUrl } from "@/lib/nfc/github-pages";
import { NfcProfileForm } from "../nfc-profile-form";

export const metadata: Metadata = { title: "Crear página NFC" };

export default async function NewNfcProfilePage() {
  await requireAdministrator();
  return <div className="mx-auto max-w-6xl space-y-7 px-5 py-8 md:px-8 lg:px-10 lg:py-10">
    <Link href="/paginas-nfc" className="inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-muted hover:text-brand-800"><ChevronLeft aria-hidden="true" className="size-4" /> Páginas NFC</Link>
    <header><p className="section-kicker">Nueva página de contacto</p><h2 className="mt-2 text-3xl font-semibold tracking-tight text-ink">Diseña tu perfil NFC</h2><p className="mt-3 max-w-2xl text-sm leading-6 text-muted">Agrega lo esencial; la vista previa se actualiza mientras escribes. Tu página se publicará en GitHub Pages al guardar.</p></header>
    <section className="surface-card p-5 sm:p-7 lg:p-8"><NfcProfileForm pagesBaseUrl={nfcPagesBaseUrl()} initialValues={{ name: "", slug: "", tagline: "", whatsapp: "", phone: "", secondaryPhone: "", address: "" }} /></section>
  </div>;
}
