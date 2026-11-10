"use client";

import Image from "next/image";
import { useState } from "react";
import { userInitials } from "@/domain/users/account-validation";

export function UserAvatar({ id, name, hasAvatar, version }: { id: string; name: string; hasAvatar: boolean; version: number }) {
  const src = `/api/avatars/${id}?v=${version}`;
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  return <span className="relative grid size-10 shrink-0 place-items-center overflow-hidden rounded-full bg-brand-100 text-sm font-bold text-brand-800">
    {hasAvatar && failedSrc !== src
      ? <Image src={src} alt={`Avatar de ${name}`} width={40} height={40} unoptimized onError={() => setFailedSrc(src)} className="size-full object-cover" />
      : <span aria-hidden="true">{userInitials(name)}</span>}
  </span>;
}
