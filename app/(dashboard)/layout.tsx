import { Suspense } from "react";
import { redirect } from "next/navigation";
import { SidebarProvider, SidebarInset, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/app-sidebar";
import { GlobalSearch } from "@/components/global-search";
import { getSessionUser } from "@/lib/auth";
import { LogoutButton } from "@/components/logout-button";
import { HeaderBreadcrumb } from "@/components/header-breadcrumb";
import { GlobalBackButton } from "@/components/global-back-button";
import { CrestHeader } from "@/components/page-crests";
import { DashboardAlarms, HeaderNotifications } from "@/components/dashboard-chrome";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  return (
    <div className="flex h-svh flex-col">
      <CrestHeader />
      <SidebarProvider className="min-h-0 flex-1">
      <AppSidebar user={{ name: user.name, role: user.role }} />
      <SidebarInset className="h-full overflow-hidden">
        <header className="flex h-14 shrink-0 items-center gap-3 border-b bg-card/80 px-4 backdrop-blur supports-[backdrop-filter]:bg-card/70">
          <SidebarTrigger className="-ml-1 size-8" />
          <span className="h-5 w-px bg-border" />
          <Suspense fallback={null}>
            <GlobalBackButton />
          </Suspense>
          <HeaderBreadcrumb />
          <div className="ml-auto flex items-center gap-1">
            <Suspense fallback={null}>
              <HeaderNotifications user={user} />
            </Suspense>
            <GlobalSearch />
            <LogoutButton />
          </div>
        </header>
        <main className="flex-1 overflow-auto p-4 md:p-8">
          <Suspense fallback={null}>
            <DashboardAlarms user={user} />
          </Suspense>
          {children}
        </main>
      </SidebarInset>
      </SidebarProvider>
    </div>
  );
}
