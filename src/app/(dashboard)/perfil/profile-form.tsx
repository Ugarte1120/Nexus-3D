"use client";

import Image from "next/image";
import { ImagePlus, X } from "lucide-react";
import { useActionState, useEffect, useId, useRef, useState } from "react";
import { MAX_AVATAR_BYTES } from "@/domain/users/account-validation";
import { UserAvatar } from "../_components/user-avatar";
import { saveProfile, type ProfileState } from "./actions";

export function ProfileForm({ user }: { user: { id: string; name: string; email: string; hasAvatar: boolean; version: number } }) {
  const [preview, setPreview] = useState<string | null>(null);
  const [fileError, setFileError] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const fileId = useId();
  const fileRef = useRef<HTMLInputElement>(null);
  function clearSelection() {
    if (fileRef.current) fileRef.current.value = "";
    setPreview(null);
    setSelectedFile(null);
    setFileError("");
  }
  const [state, action, pending] = useActionState(async (previous: ProfileState, form: FormData) => {
    const result = await saveProfile(previous, form);
    clearSelection();
    return result;
  }, {} as ProfileState);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);
  return <form action={action} className="space-y-6">
    <div className="flex items-center gap-4">
      {preview ? <Image src={preview} alt="Vista previa de tu foto" width={80} height={80} unoptimized className="size-20 rounded-full object-cover" /> : <UserAvatar {...user} />}
      <div><p className="text-sm font-semibold">Tu foto de perfil</p><p className="mt-1 text-xs text-muted">{preview ? "Vista previa · guarda el perfil para aplicar el cambio" : "Personaliza cómo apareces en tu negocio"}</p></div>
    </div>
    <div className="space-y-3">
    <label className="block text-sm font-semibold">
      <span>Cambiar foto</span>
      <input ref={fileRef} type="file" name="avatar" accept="image/jpeg,image/png,image/webp" disabled={pending} aria-describedby={`${fileId}-help${fileError ? ` ${fileId}-error` : ""}`} aria-invalid={Boolean(fileError)} className="peer sr-only" onChange={event => {
        const file = event.currentTarget.files?.[0];
        setFileError("");
        if (file && (file.size > MAX_AVATAR_BYTES || !["image/jpeg", "image/png", "image/webp"].includes(file.type))) {
          setFileError("Selecciona una imagen JPG, PNG o WebP de hasta 2 MB."); event.currentTarget.value = ""; setPreview(null); setSelectedFile(null); return;
        }
        setSelectedFile(file ?? null);
        setPreview(file ? URL.createObjectURL(file) : null);
      }} />
      <span className={`group mt-2 flex min-h-28 items-center gap-4 rounded-xl border border-dashed px-4 py-5 transition peer-focus-visible:border-brand-500 peer-focus-visible:ring-4 peer-focus-visible:ring-brand-100 peer-disabled:cursor-not-allowed peer-disabled:opacity-50 ${fileError ? "border-red-300 bg-red-50" : "border-brand-300 bg-brand-50/60 hover:border-brand-500 hover:bg-brand-50"} ${pending ? "cursor-not-allowed" : "cursor-pointer"}`}>
        <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-surface text-brand-700 shadow-sm ring-1 ring-brand-100"><ImagePlus aria-hidden="true" className="size-6" /></span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-ink">{selectedFile ? "Imagen seleccionada" : "Selecciona tu nueva foto"}</span>
          <span aria-live="polite" className="mt-1 block truncate text-xs font-normal text-muted">{selectedFile ? `${selectedFile.name} · ${Math.max(1, Math.ceil(selectedFile.size / 1024))} KB` : "Elige una imagen de tu dispositivo"}</span>
          <span id={`${fileId}-help`} className="mt-2 block text-xs font-normal text-muted">JPG, PNG o WebP · máximo 2 MB</span>
        </span>
        <span className="hidden shrink-0 rounded-lg bg-brand-700 px-4 py-2.5 text-xs font-semibold text-white transition group-hover:bg-brand-800 sm:inline-flex">{selectedFile ? "Cambiar" : "Examinar"}</span>
      </span>
    </label>
    {selectedFile && <button type="button" disabled={pending} onClick={clearSelection} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-muted transition hover:bg-brand-50 hover:text-brand-800 disabled:cursor-not-allowed disabled:opacity-50"><X aria-hidden="true" className="size-4" />Cancelar selección</button>}
    {fileError && <p id={`${fileId}-error`} role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{fileError}</p>}
    </div>
    <label className="block text-sm font-semibold">Nombre<input name="name" required maxLength={120} defaultValue={user.name} autoComplete="name" className="mt-2 h-12 w-full rounded-xl border border-line px-4 text-base" /></label>
    <div><p className="text-sm font-semibold">Correo electrónico</p><p className="mt-2 text-sm text-muted">{user.email}</p><p className="mt-2 text-xs text-muted">Rol: Administrador. Para cambiar tu correo, contacta al responsable del sistema.</p></div>
    <div aria-live="polite">{state.message && <p className={`rounded-xl p-3 text-sm ${state.status === "error" ? "bg-red-50 text-red-700" : "bg-emerald-50 text-emerald-700"}`}>{state.message}</p>}</div>
    <div className="flex flex-col gap-3 sm:flex-row">
      <button name="intent" value="save" disabled={pending || Boolean(fileError)} className="min-h-12 rounded-xl bg-brand-950 px-5 py-3 font-bold text-white disabled:opacity-50">{pending ? "Guardando…" : "Guardar perfil"}</button>
      {user.hasAvatar && <button name="intent" value="remove" disabled={pending} onClick={clearSelection} className="min-h-12 rounded-xl border border-line px-5 py-3 font-semibold text-red-700 disabled:opacity-50">Quitar foto</button>}
    </div>
  </form>;
}
