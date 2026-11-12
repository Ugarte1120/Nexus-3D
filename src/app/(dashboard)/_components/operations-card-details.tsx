import Image from "next/image";
import Link from "next/link";
import { FileText, ImageOff } from "lucide-react";
import { shortId } from "@/domain/operations/format";

export function QuoteReference({ quoteId }: { quoteId: string | null }) {
  return quoteId ? <p className="flex min-h-11 flex-wrap items-center gap-x-2 text-sm"><span className="text-muted">Cotización:</span><Link href={`/cotizaciones/${quoteId}`} className="inline-flex min-h-11 items-center gap-2 font-semibold text-brand-800 underline decoration-brand-200 underline-offset-4 hover:decoration-brand-800">
    <FileText size={16} aria-hidden="true" />COT-{shortId(quoteId)}
  </Link></p> : <p className="flex min-h-11 items-center text-xs text-muted">Pedido directo</p>;
}

export function ProductThumbnail({ image, description, compact = false }: {
  image?: { publicUrl: string; altText: string | null } | null;
  description: string;
  compact?: boolean;
}) {
  return <div className={`relative flex ${compact ? "size-11" : "size-16"} shrink-0 items-center justify-center overflow-hidden rounded-xl border border-line bg-canvas ${compact ? "" : "sm:size-20"}`}>
    {image ? <Image src={image.publicUrl} alt={image.altText || description} fill sizes={compact ? "44px" : "(max-width: 639px) 64px, 80px"} className="object-contain" /> :
      <span role="img" aria-label={`Sin foto: ${description}`} className="flex flex-col items-center gap-1 text-muted"><ImageOff size={20} aria-hidden="true" />{!compact && <span className="text-[10px]">Sin foto</span>}</span>}
  </div>;
}
