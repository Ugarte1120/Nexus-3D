import {
  Boxes,
  Calculator,
  ChartNoAxesCombined,
  ClipboardList,
  ContactRound,
  Factory,
  FileText,
  House,
  PackageSearch,
  Settings,
  Users,
  type LucideIcon,
} from "lucide-react";

export type NavigationItem = {
  href: string;
  label: string;
  icon: LucideIcon;
};

export const navigationItems: readonly NavigationItem[] = [
  { href: "/", label: "Inicio", icon: House },
  { href: "/calculadora", label: "Calculadora", icon: Calculator },
  { href: "/catalogo", label: "Catálogo", icon: PackageSearch },
  { href: "/inventario", label: "Inventario", icon: Boxes },
  { href: "/cotizaciones", label: "Cotizaciones", icon: FileText },
  { href: "/pedidos", label: "Pedidos", icon: ClipboardList },
  { href: "/produccion", label: "Producción", icon: Factory },
  { href: "/paginas-nfc", label: "Páginas NFC", icon: ContactRound },
  { href: "/finanzas", label: "Finanzas", icon: ChartNoAxesCombined },
  { href: "/configuracion", label: "Configuración", icon: Settings },
  { href: "/usuarios", label: "Usuarios", icon: Users },
];

export const mobileNavigationItems: readonly NavigationItem[] = [
  { href: "/", label: "Inicio", icon: House },
  { href: "/calculadora", label: "Calculadora", icon: Calculator },
  { href: "/catalogo", label: "Catálogo", icon: PackageSearch },
  { href: "/pedidos", label: "Pedidos", icon: ClipboardList },
];

export function isNavigationItemActive(pathname: string, href: string) {
  if (href === "/") {
    return pathname === href;
  }

  return pathname === href || pathname.startsWith(`${href}/`);
}

export function getNavigationTitle(pathname: string) {
  if (pathname === "/perfil") return "Mi perfil";
  return (
    navigationItems.find((item) =>
      isNavigationItemActive(pathname, item.href),
    )?.label ?? "Nexus 3D"
  );
}
