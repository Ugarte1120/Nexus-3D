import type { Metadata } from "next";
import { requireAdministrator } from "@/lib/auth/require-authenticated-user";
import { ProfileForm } from "./profile-form";
import { ThemeChoices } from "@/app/_components/theme-control";

export const metadata: Metadata = { title: "Mi perfil" };

export default async function ProfilePage() {
  const profile = await requireAdministrator();
  return <div className="mx-auto max-w-3xl space-y-6 px-5 py-8 md:px-8 lg:py-10"><header><p className="section-kicker">Tu cuenta</p><h2 className="mt-2 text-3xl font-semibold">Mi perfil</h2></header><section className="surface-card p-6"><ProfileForm user={{ id: profile.id, name: profile.name, email: profile.email, hasAvatar: Boolean(profile.avatarPath), version: profile.updatedAt.getTime() }} /></section><section className="surface-card p-5"><ThemeChoices /></section></div>;
}
