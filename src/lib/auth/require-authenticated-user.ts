import "server-only";

import { redirect } from "next/navigation";
import { getCurrentAccount } from "./current-account";

export async function requireAuthenticatedUser() {
  const account = await getCurrentAccount();
  if (!account) redirect("/auth/acceso");
  return account.claims;
}

export async function requireAdministrator() {
  const account = await getCurrentAccount();
  if (!account) redirect("/auth/acceso");
  return account.profile;
}
