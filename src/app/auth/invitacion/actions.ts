"use server";

import { redirect } from "next/navigation";
import { validatePassword } from "@/domain/users/account-validation";
import { AccountManagementError, redeemAccountLink } from "@/lib/auth/account-management";
import { validAccountToken } from "@/lib/auth/account-tokens";
import { createClient } from "@/lib/supabase/server";

export type AcceptLinkState = { status?: "error" | "success"; message?: string };

export async function completeAccountLink(_previous: AcceptLinkState, form: FormData): Promise<AcceptLinkState> {
  const token = form.get("token");
  const password = form.get("password");
  const passwordError = validatePassword(password, form.get("confirmation"));
  if (!validAccountToken(token)) return { status: "error", message: "El enlace no es válido. Abre el enlace completo que te compartió el administrador." };
  if (passwordError) return { status: "error", message: passwordError };
  let email: string;
  try {
    email = await redeemAccountLink(token, password as string);
  } catch (error) {
    return { status: "error", message: error instanceof AccountManagementError ? error.message : "No se pudo completar el proceso. Intenta nuevamente o contacta al administrador." };
  }
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password: password as string });
  if (error) return { status: "success", message: "Tu contraseña se guardó. Ya puedes iniciar sesión con tu correo y contraseña." };
  redirect("/");
}
