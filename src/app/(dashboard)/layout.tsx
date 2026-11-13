import Image from "next/image";
import { CurrentPageTitle } from "./_components/current-page-title";
import { DashboardNavigation } from "./_components/dashboard-navigation";
import { UserMenu } from "./_components/user-menu";
import { MobileBottomNavigation } from "./_components/mobile-bottom-navigation";
import { BrandLogo } from "@/app/_components/brand-logo";
import { requireAdministrator } from "@/lib/auth/require-authenticated-user";
import { getPendingCounts } from "@/db/pending-counts";
import { DashboardRefresh } from "./_components/dashboard-refresh";
import { MobileBackLink } from "./_components/mobile-back-link";

export default async function DashboardLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const profile = await requireAdministrator();
  const pendingCounts = await getPendingCounts(profile.businessId);
  return (
    <div className="dashboard-shell min-h-screen bg-canvas text-ink">
      <DashboardRefresh />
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

        <DashboardNavigation variant="desktop" pendingCounts={pendingCounts} />
      </aside>

      <main className="min-h-screen min-w-0 pb-[calc(5rem+env(safe-area-inset-bottom))] lg:pb-0 lg:pl-72">
        <header className="sticky top-0 z-30 border-b border-line bg-surface/95 px-4 py-3 backdrop-blur-xl md:px-8 lg:relative lg:px-10 lg:py-4">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2 lg:hidden"><MobileBackLink /><BrandLogo className="h-9 w-auto sm:h-11" /></div>
            <CurrentPageTitle />
            <UserMenu user={{ id: profile.id, name: profile.name, email: profile.email, hasAvatar: Boolean(profile.avatarPath), version: profile.updatedAt.getTime() }} />
          </div>
        </header>

        {children}
      </main>
      <MobileBottomNavigation pendingCounts={pendingCounts} />
    </div>
  );
}
