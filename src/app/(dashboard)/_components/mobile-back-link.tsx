"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowLeft } from "lucide-react";

export function getMobileBackDestination(pathname: string) {
  if (/^\/catalogo\/(nuevo|[^/]+\/editar)\/?$/.test(pathname)) return { href: "/catalogo", label: "Volver al catálogo" };
  if (/^\/cotizaciones\/(?:solicitudes\/)?[^/]+\/?$/.test(pathname)) return { href: "/cotizaciones", label: "Volver a cotizaciones" };
  if (/^\/pedidos\/[^/]+\/?$/.test(pathname)) return { href: "/pedidos", label: "Volver a pedidos" };
  if (/^\/produccion\/[^/]+\/?$/.test(pathname)) return { href: "/produccion", label: "Volver a producción" };
  return null;
}

export function MobileBackLink() {
  const destination = getMobileBackDestination(usePathname());
  if (!destination) return null;
  return <Link href={destination.href} aria-label={destination.label} className="inline-flex size-11 shrink-0 items-center justify-center rounded-full text-brand-800 transition hover:bg-brand-50 focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none"><ArrowLeft aria-hidden="true" className="size-5" /></Link>;
}
