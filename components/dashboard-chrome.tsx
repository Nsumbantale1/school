import { BackupFridayReminder } from "@/components/backup-friday-reminder";
import { NotificationsBell } from "@/components/notifications-bell";
import { CertificateApprovalAlarm } from "@/components/certificate-approval-alarm";
import { ResultChangeAlarm } from "@/components/result-change-alarm";
import { ProgressAuthorityAlarm } from "@/components/progress-authority-alarm";
import { AdminEditAlarm } from "@/components/admin-edit-alarm";
import type { SessionUser } from "@/lib/auth";
import { getLastBackupDate } from "@/lib/utils/backup-tracker";
import { getUnreadNotifications, listUnreadByKind } from "@/lib/utils/notify";
import { listCertificateAlarms } from "@/lib/utils/certificate-requests";
import { listResultChangeAlarms } from "@/lib/utils/result-changes";
import { listPendingProgressAuthorities } from "@/lib/utils/progress-authority";

export async function HeaderNotifications({ user }: { user: SessionUser }) {
  const unread = await getUnreadNotifications(user.userId, 10).catch((error) => {
    console.warn("Notifications unavailable:", error);
    return [];
  });

  return (
    <NotificationsBell
      unreadCount={unread.length}
      items={unread.slice(0, 8).map((notice) => ({
        id: notice.id,
        title: notice.title,
        body: notice.body,
        href: notice.href,
        createdAt: notice.createdAt.toISOString(),
      }))}
    />
  );
}

export async function DashboardAlarms({ user }: { user: SessionUser }) {
  const watchesEdits = user.role === "chief_instructor" || user.role === "commandant";

  const [lastBackupAt, alarms, resultChangeAlarms, progressAuthorityCount, adminEditNotices] =
    await Promise.all([
      user.role === "admin" ? getLastBackupDate().catch(() => null) : Promise.resolve(null),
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

  return (
    <>
      {user.role === "admin" && (
        <BackupFridayReminder lastBackupAt={lastBackupAt?.toISOString() ?? null} />
      )}
      <ResultChangeAlarm role={user.role} alarms={resultChangeAlarms} />
      <AdminEditAlarm notices={adminEditNotices} />
      <ProgressAuthorityAlarm count={progressAuthorityCount} />
      <CertificateApprovalAlarm alarms={alarms} />
    </>
  );
}
