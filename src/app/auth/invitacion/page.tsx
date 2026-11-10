import type { Metadata } from "next";
import { AcceptLinkForm } from "./accept-link-form";
import { ThemeSelect } from "@/app/_components/theme-control";

export const metadata: Metadata = { title: "Configurar acceso", robots: { index: false, follow: false }, referrer: "no-referrer" };

export default function InvitationPage() {
  return <main className="flex min-h-dvh items-center justify-center px-5 py-10">
    <section className="surface-card w-full max-w-md p-6 sm:p-8"><div className="mb-5 flex justify-end"><ThemeSelect /></div><p className="section-kicker">Nexus 3D</p><h1 className="mt-3 text-2xl font-semibold">Configura tu contraseña</h1><p className="mt-3 text-sm leading-6 text-muted">Acepta tu invitación o recupera el acceso mediante el enlace privado que te compartió un administrador.</p><AcceptLinkForm /></section>
  </main>;
}
