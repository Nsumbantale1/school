import { Suspense } from "react";
import { redirect } from "next/navigation";
import { SidebarProvider, SidebarInset, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/app-sidebar";
import { GlobalSearch } from "@/components/global-search";
import { BackupFridayReminder } from "@/components/backup-friday-reminder";
import { NotificationsBell } from "@/components/notifications-bell";
import { getSessionUser } from "@/lib/auth";
import { getLastBackupDate } from "@/lib/utils/backup-tracker";
import { getUnreadNotifications, listUnreadByKind } from "@/lib/utils/notify";
import { listCertificateAlarms } from "@/lib/utils/certificate-requests";
import { CertificateApprovalAlarm } from "@/components/certificate-approval-alarm";
import { listResultChangeAlarms } from "@/lib/utils/result-changes";
import { ResultChangeAlarm } from "@/components/result-change-alarm";
import { listPendingProgressAuthorities } from "@/lib/utils/progress-authority";
import { ProgressAuthorityAlarm } from "@/components/progress-authority-alarm";
import { LogoutButton } from "@/components/logout-button";
import { HeaderBreadcrumb } from "@/components/header-breadcrumb";
import { GlobalBackButton } from "@/components/global-back-button";
import { AdminEditAlarm } from "@/components/admin-edit-alarm";
import { CrestHeader } from "@/components/page-crests";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const watchesEdits =
    user.role === "chief_instructor" || user.role === "commandant";

  const [lastBackupAt, unread, alarms, resultChangeAlarms, progressAuthorityCount, adminEditNotices] = await Promise.all([
    user.role === "admin"
      ? getLastBackupDate().catch(() => null)
      : Promise.resolve(null),
    getUnreadNotifications(user.userId, 10).catch((error) => {
      console.warn("Notifications unavailable:", error);
      return [];
    }),
    listCertificateAlarms(user.role).catch((error) => {
      console.warn("Certificate alarms unavailable:", error);
      return [];
    }),
    listResultChangeAlarms(user).catch((error) => {
      console.warn("Result change alarms unavailable:", error);
      return [];
    }),
    user.role === "chief_instructor"
      ? listPendingProgressAuthorities()
          .then((rows) => rows.length)
          .catch((error) => {
            console.warn("Weekly authority unavailable:", error);
            return 0;
          })
      : Promise.resolve(0),
    watchesEdits
      ? listUnreadByKind(user.userId, "admin_edit", 3).catch((error) => {
          console.warn("Admin edit notices unavailable:", error);
          return [];
        })
      : Promise.resolve([]),
  ]);
  const unreadCount = unread.length;
  const unreadItems = unread.slice(0, 8);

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
            <NotificationsBell
              unreadCount={unreadCount}
              items={unreadItems.map((n) => ({
                id: n.id,
                title: n.title,
                body: n.body,
                href: n.href,
                createdAt: n.createdAt.toISOString(),
              }))}
            />
            <GlobalSearch />
            <LogoutButton />
          </div>
        </header>
        <main className="flex-1 overflow-auto p-4 md:p-8">
          {user.role === "admin" && (
            <BackupFridayReminder
              lastBackupAt={lastBackupAt?.toISOString() ?? null}
            />
          )}
          <ResultChangeAlarm role={user.role} alarms={resultChangeAlarms} />
          <AdminEditAlarm notices={adminEditNotices} />
          <ProgressAuthorityAlarm count={progressAuthorityCount} />
          <CertificateApprovalAlarm alarms={alarms} />
          {children}
        </main>
      </SidebarInset>
      </SidebarProvider>
    </div>
  );
}
