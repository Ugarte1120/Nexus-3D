import Image from "next/image";
import { CurrentPageTitle } from "./_components/current-page-title";
import { DashboardNavigation } from "./_components/dashboard-navigation";
import { UserMenu } from "./_components/user-menu";
import { MobileNavigation } from "./_components/mobile-navigation";
import { requireAdministrator } from "@/lib/auth/require-authenticated-user";

export default async function DashboardLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const profile = await requireAdministrator();
  return (
    <div className="min-h-screen bg-canvas text-ink">
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-72 flex-col border-r border-white/10 bg-brand-950 px-5 py-6 text-white lg:flex">
        <div className="flex h-16 items-center px-2">
          <Image
            src="/brand/nexus-02-horizontal-dark.png"
            alt="Nexus"
            width={371}
            height={143}
            priority
            className="h-16 w-auto object-contain object-left"
          />
        </div>

        <DashboardNavigation variant="desktop" />
      </aside>

      <main className="min-h-screen min-w-0 lg:pl-72">
        <header className="relative z-30 border-b border-line bg-surface/90 px-4 py-3 backdrop-blur md:px-8 lg:px-10 lg:py-4">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-3">
            <MobileNavigation />
            <Image
              src="/brand/nexus-horizontal.svg"
              alt="Nexus"
              width={120}
              height={46}
              priority
              className="hidden h-11 w-auto shrink-0 object-contain object-left sm:block lg:hidden dark:brightness-0 dark:invert"
            />
            <CurrentPageTitle />
            <UserMenu user={{ id: profile.id, name: profile.name, email: profile.email, hasAvatar: Boolean(profile.avatarPath), version: profile.updatedAt.getTime() }} />
          </div>
        </header>

        {children}
      </main>
    </div>
  );
}
