import Image from "next/image";

export function BrandLogo({ className = "h-10 w-auto", inverse = false }: { className?: string; inverse?: boolean }) {
  if (inverse) return <Image src="/brand/nexus-02-horizontal-dark.png" alt="Nexus 3D" width={371} height={143} className={className} />;
  return <span className="inline-flex shrink-0" aria-label="Nexus 3D">
    <Image src="/brand/nexus-horizontal.svg" alt="Nexus 3D" width={371} height={143} className={`${className} dark:hidden`} />
    <Image src="/brand/nexus-02-horizontal-dark.png" alt="Nexus 3D" width={371} height={143} className={`${className} hidden dark:block`} />
  </span>;
}
