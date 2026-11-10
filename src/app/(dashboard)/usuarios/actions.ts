"use server";

import { revalidatePath } from "next/cache";
import { normalizeEmail } from "@/domain/users/account-validation";
import { requireAdministrator } from "@/lib/auth/require-authenticated-user";
import { AccountManagementError, issueAccountLink, revokeAccountLink, setAccountEnabled } from "@/lib/auth/account-management";

export type UserActionState = { status?: "error" | "success"; message?: string; url?: string; expiresAt?: string };

export async function manageUsers(_previous: UserActionState, form: FormData): Promise<UserActionState> {
  const actor = await requireAdministrator();
  const intent = form.get("intent");
  const userId = form.get("userId");
  try {
    let link: { url: string; expiresAt: string } | undefined;
    if (intent === "invite") {
      const email = normalizeEmail(form.get("email"));
      const name = typeof form.get("name") === "string" ? String(form.get("name")).trim() : "";
      if (!email || !name || name.length > 120) return { status: "error", message: "Ingresa un nombre y correo válidos." };
      link = await issueAccountLink(actor.id, { email, name });
    } else if ((intent === "regenerate" || intent === "recovery") && typeof userId === "string") {
      link = await issueAccountLink(actor.id, { userId, recovery: intent === "recovery" });
    } else if ((intent === "disable" || intent === "enable") && typeof userId === "string") {
      await setAccountEnabled(actor.id, userId, intent === "enable");
    } else if (intent === "revoke" && typeof form.get("linkId") === "string") {
      await revokeAccountLink(actor.id, String(form.get("linkId")));
    } else return { status: "error", message: "Acción no válida." };
    revalidatePath("/usuarios");
    return { status: "success", message: link ? "Enlace generado. Cópialo y compártelo por un canal privado. No se envió ningún correo." : "Cambio guardado.", ...link };
  } catch (error) {
    return { status: "error", message: error instanceof AccountManagementError ? error.message : "No se pudo completar la acción. Revisa la configuración del servidor e intenta nuevamente." };
  }
}
