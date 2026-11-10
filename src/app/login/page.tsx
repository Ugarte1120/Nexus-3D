import Image from "next/image";
import { LoginForm } from "./login-form";
import { BrandLogo } from "@/app/_components/brand-logo";
import { ThemeChoices } from "@/app/_components/theme-control";

export default function LoginPage() {
  return (
    <main className="grid min-h-screen bg-surface lg:grid-cols-[1.05fr_0.95fr]">
      <section className="hero-panel relative hidden overflow-hidden p-12 text-white lg:grid lg:place-items-center">
        <div className="relative z-10 w-full max-w-xl">
          <Image
            src="/brand/nexus-02-horizontal-dark.png"
            alt="Nexus"
            width={371}
            height={143}
            priority
            className="mb-10 h-20 w-auto object-contain object-left"
          />
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-sky-200">
            Operación privada
          </p>
          <h1 className="mt-5 text-4xl font-semibold tracking-[-0.04em] xl:text-5xl">
            Cada impresión empieza con una decisión rentable.
          </h1>
          <p className="mt-5 max-w-lg text-base leading-7 text-sky-100/70">
            Controla materiales, costos, pedidos y producción desde un solo
            lugar protegido.
          </p>
        </div>
        <div className="hero-contours" aria-hidden="true">
          <span />
          <span />
          <span />
          <span />
        </div>
      </section>

      <section className="flex items-center justify-center bg-canvas px-5 py-12 sm:px-10">
        <div className="w-full max-w-md">
          <div className="mb-8 lg:hidden"><BrandLogo className="h-14 w-auto" /></div>
          <p className="section-kicker">Bienvenido</p>
          <h2 className="mt-2 text-3xl font-semibold tracking-[-0.035em] text-ink">
            Ingresa a Nexus 3D
          </h2>
          <p className="mt-3 text-sm leading-6 text-muted">
            Este sistema es privado. Utiliza la cuenta autorizada para acceder
            al taller.
          </p>
          <LoginForm />
          <div className="mt-8 border-t border-line pt-5"><ThemeChoices /></div>
          <p className="mt-8 text-center text-xs leading-5 text-muted">
            Si no tienes acceso, solicita una cuenta al administrador del negocio.
          </p>
        </div>
      </section>
    </main>
  );
}
