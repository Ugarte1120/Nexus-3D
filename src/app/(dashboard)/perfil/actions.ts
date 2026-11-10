"use server";

import { revalidatePath } from "next/cache";
import { getPrisma } from "@/db/client";
import { avatarExtension, MAX_AVATAR_BYTES } from "@/domain/users/account-validation";
import { requireAdministrator } from "@/lib/auth/require-authenticated-user";
import { withAccountLock } from "@/lib/auth/account-management";
import { createClient } from "@/lib/supabase/server";

export type ProfileState = { status?: "error" | "success"; message?: string };

export async function saveProfile(_previous: ProfileState, form: FormData): Promise<ProfileState> {
  const actor = await requireAdministrator();
  const name = typeof form.get("name") === "string" ? String(form.get("name")).trim() : "";
  if (!name || name.length > 120) return { status: "error", message: "El nombre debe tener entre 1 y 120 caracteres." };
  const intent = form.get("intent");
  if (intent !== "save" && intent !== "remove") return { status: "error", message: "Acción no válida." };
  const supabase = await createClient();
  let uploadedPath: string | null = null;
  let oldPath: string | null = null;
  try {
    const file = form.get("avatar");
    if (intent !== "remove" && file instanceof File && file.size > 0) {
      if (file.size > MAX_AVATAR_BYTES) return { status: "error", message: "La foto no puede superar 2 MB." };
      const bytes = new Uint8Array(await file.arrayBuffer());
      const extension = avatarExtension(bytes, file.type);
      if (!extension) return { status: "error", message: "Sube una imagen JPG, PNG o WebP válida (máximo 2 MB)." };
      uploadedPath = `${actor.id}/${crypto.randomUUID()}.${extension}`;
      const { error } = await supabase.storage.from("avatars").upload(uploadedPath, bytes, { contentType: file.type, upsert: false, cacheControl: "0" });
      if (error) return { status: "error", message: "No se pudo subir la foto. Intenta nuevamente." };
    }
    await withAccountLock(async tx => {
      const current = await tx.userProfile.findUnique({ where: { id: actor.id } });
      if (!current || current.status !== "ACTIVE") throw new Error("Inactive account");
      oldPath = current.avatarPath;
      await tx.userProfile.update({ where: { id: actor.id }, data: {
        name, ...(intent === "remove" ? { avatarPath: null } : uploadedPath ? { avatarPath: uploadedPath } : {}),
      } });
    });
    if (oldPath && (uploadedPath || intent === "remove")) {
      const { error } = await supabase.storage.from("avatars").remove([oldPath]);
      if (error) console.error("Unable to remove superseded avatar");
    }
    revalidatePath("/", "layout");
    revalidatePath("/usuarios");
    return { status: "success", message: intent === "remove" ? "Foto eliminada." : "Perfil actualizado." };
  } catch {
    if (uploadedPath) {
      // Do not remove a file if the transaction actually committed before a connection error.
      const current = await getPrisma().userProfile.findUnique({ where: { id: actor.id } }).catch(() => null);
      if (current && current.avatarPath !== uploadedPath) await supabase.storage.from("avatars").remove([uploadedPath]);
    }
    return { status: "error", message: "No se pudo guardar el perfil. Intenta nuevamente." };
  }
}
