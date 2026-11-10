import Link from "next/link";
import { logout } from "@/app/actions/auth";
import { ThemeSelect } from "@/app/_components/theme-control";

export default function AccessDeniedPage() {
  return <main className="flex min-h-dvh items-center justify-center px-5 py-10">
    <section className="surface-card w-full max-w-md space-y-5 p-6"><div className="flex justify-end"><ThemeSelect /></div><p className="section-kicker">Nexus 3D</p><h1 className="text-2xl font-semibold">Acceso no habilitado</h1><p className="text-sm leading-6 text-muted">Tu cuenta no tiene una membresía activa. Si recibiste una invitación, abre el enlace completo para definir tu contraseña. En otro caso, contacta al administrador.</p><p className="text-xs leading-5 text-muted">En una instalación nueva, el responsable del servidor debe configurar el administrador inicial.</p><form action={logout}><button className="min-h-11 rounded-xl bg-brand-950 px-4 py-2 font-semibold text-white">Cerrar sesión</button></form><Link href="/login" className="block text-sm font-semibold text-brand-700">Volver al inicio de sesión</Link></section>
  </main>;
}
