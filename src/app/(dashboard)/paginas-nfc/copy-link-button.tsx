"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";

export function CopyNfcLinkButton({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);
  const [failed, setFailed] = useState(false);
  return <div className="flex flex-wrap items-center gap-2"><button type="button" onClick={async () => {
    try { await navigator.clipboard.writeText(url); setCopied(true); setFailed(false); }
    catch { setFailed(true); setCopied(false); }
  }} className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-brand-50 px-3 text-xs font-semibold text-brand-800 hover:bg-brand-100">{copied ? <Check aria-hidden="true" className="size-3.5" /> : <Copy aria-hidden="true" className="size-3.5" />}{copied ? "Copiado" : "Copiar URL para NFC"}</button>{failed && <span role="status" className="text-[11px] text-muted">Selecciona y copia el enlace manualmente.</span>}</div>;
}
