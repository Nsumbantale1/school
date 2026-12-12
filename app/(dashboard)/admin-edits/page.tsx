export const dynamic = "force-dynamic";

import Link from "next/link";
import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { appNotifications } from "@/lib/db/schema";
import { requireRole } from "@/lib/auth/guards";
import { PageHeader } from "@/components/page-header";
import { BackButton } from "@/components/back-button";
import { Card, CardContent } from "@/components/ui/card";
import {
  adminEditHref,
  adminEditLabel,
  listRecentAdminEdits,
} from "@/lib/utils/admin-edit-notice";

function verb(action: string) {
  if (action === "create") return "added";
  if (action === "delete") return "removed";
  return "edited";
}

export default async function AdminEditsPage() {
  const user = await requireRole(["chief_instructor", "commandant"]);

  await db
    .update(appNotifications)
    .set({ isRead: true })
    .where(
      and(
        eq(appNotifications.userId, user.userId),
        eq(appNotifications.kind, "admin_edit"),
        eq(appNotifications.isRead, false)
      )
    );

  const rows = await listRecentAdminEdits(60);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Admin edits"
        description="Every change an admin makes, except results and marks. Chief Instructor and Commandant both see this list."
      >
        <BackButton fallbackHref="/dashboard" />
      </PageHeader>

      {rows.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            No admin edits yet.
          </CardContent>
        </Card>
      ) : (
        <ul className="space-y-2">
          {rows.map((row) => {
            const href = adminEditHref(row.tableName, row.recordId);
            const when = new Date(row.createdAt).toLocaleString("en-GB", {
              day: "2-digit",
              month: "short",
              year: "numeric",
              hour: "2-digit",
              minute: "2-digit",
            });
            return (
              <li key={row.logId}>
                <Link
                  href={href}
                  className="block rounded-xl border border-[#ddd6c6] bg-[#fbf8f1] px-4 py-3 transition hover:border-[#1a5c2e]/40 dark:border-border dark:bg-card"
                >
                  <p className="text-sm font-semibold text-[#142016] dark:text-foreground">
                    {row.userName || "Admin"} {verb(row.action)} a {adminEditLabel(row.tableName)}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Record {row.recordId} · {when}
                  </p>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
