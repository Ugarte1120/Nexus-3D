import Image from "next/image";
import { LoginForm } from "./login-form";

export default function LoginPage() {
  return (
    <main className="grid min-h-screen bg-white lg:grid-cols-[1.05fr_0.95fr]">
      <section className="hero-panel relative hidden overflow-hidden p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <Image
          src="/brand/nexus-horizontal-dark.svg"
          alt="Nexus"
          width={190}
          height={110}
          priority
          className="h-20 w-auto object-contain object-left"
        />
        <div className="relative z-10 max-w-xl pb-12">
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
        <Image
          src="/brand/nexus-symbol-mono.svg"
          alt=""
          aria-hidden="true"
          width={520}
          height={470}
          className="absolute -bottom-36 -right-24 w-[30rem] opacity-[0.06]"
        />
      </section>

      <section className="flex items-center justify-center bg-canvas px-5 py-12 sm:px-10">
        <div className="w-full max-w-md">
          <Image
            src="/brand/nexus-horizontal.svg"
            alt="Nexus"
            width={155}
            height={64}
            priority
            className="mb-10 h-16 w-auto object-contain object-left lg:hidden"
          />
          <p className="section-kicker">Bienvenido</p>
          <h2 className="mt-2 text-3xl font-semibold tracking-[-0.035em] text-ink">
            Ingresa a Nexus 3D
          </h2>
          <p className="mt-3 text-sm leading-6 text-muted">
            Este sistema es privado. Utiliza la cuenta autorizada para acceder
            al taller.
          </p>
          <LoginForm />
          <p className="mt-8 text-center text-xs leading-5 text-muted">
            Si no tienes acceso, solicita una cuenta al administrador del negocio.
          </p>
        </div>
      </section>
    </main>
  );
}
