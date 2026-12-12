import { and, desc, eq, notInArray, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { auditLogs, users } from "@/lib/db/schema";
import { notifyUsersByRole } from "@/lib/utils/notify";
import type { AuditOptions } from "@/lib/utils/audit";

const SKIP_TABLES = ["results", "progress_tests", "result_changes", "result_change_items", "system_backup"];

const TABLE_LABEL: Record<string, string> = {
  students: "student",
  courses: "course",
  course_intakes: "intake",
  enrollments: "enrollment",
  users: "user",
  course_notices: "course notice",
  course_exercises: "course exercise",
  presentations: "presentation",
  certificate_requests: "certificate request",
  course_prerequisites: "course prerequisite",
};

export function shouldNotifyOfficials(options: AuditOptions): boolean {
  if (options.user?.role !== "admin") return false;
  if (SKIP_TABLES.includes(options.tableName)) return false;
  const event = options.newValues?.event;
  if (event === "logout" || event === "login") return false;
  return true;
}

export function adminEditLabel(tableName: string): string {
  return TABLE_LABEL[tableName] ?? tableName.replace(/_/g, " ");
}

export function adminEditHref(tableName: string, recordId: string): string {
  if (tableName === "students") return `/students/${encodeURIComponent(recordId)}`;
  if (tableName === "courses" && /^\d+$/.test(recordId)) return `/courses/${recordId}`;
  if (tableName === "course_intakes" && /^\d+$/.test(recordId)) return `/intakes/${recordId}`;
  if (tableName === "enrollments" && /^\d+$/.test(recordId)) return `/enrollments/${recordId}`;
  if (recordId.startsWith("intake:")) return `/intakes/${recordId.slice("intake:".length)}`;
  if (tableName === "certificate_requests" && /^\d+$/.test(recordId)) {
    return `/certificates/${recordId}`;
  }
  if (tableName === "users") return "/users";
  if (tableName === "course_notices" || tableName === "course_exercises") return "/course-notices";
  if (tableName === "presentations") return "/presentations";
  return "/admin-edits";
}

function fieldNames(values?: Record<string, unknown> | null): string[] {
  if (!values) return [];
  return Object.keys(values)
    .filter((key) => !/password|secret|token|hash/i.test(key) && key !== "event")
    .slice(0, 6);
}

export async function notifyOfficialsOfAdminEdit(opts: {
  actorName: string;
  action: "create" | "update" | "delete";
  tableName: string;
  recordId: string;
  values?: Record<string, unknown> | null;
}) {
  const label = adminEditLabel(opts.tableName);
  const verb = opts.action === "create" ? "added" : opts.action === "delete" ? "removed" : "edited";
  const fields = fieldNames(opts.values);
  const detail = fields.length > 0 ? ` Changed: ${fields.join(", ")}.` : "";

  return notifyUsersByRole({
    roles: ["chief_instructor", "commandant"],
    kind: "admin_edit",
    title: `Admin ${verb} a ${label}`,
    body: `${opts.actorName} ${verb} ${label} ${opts.recordId}.${detail}`,
    href: "/admin-edits",
  });
}

export async function listRecentAdminEdits(limit = 40) {
  return db
    .select({
      logId: auditLogs.logId,
      userName: auditLogs.userName,
      action: auditLogs.action,
      tableName: auditLogs.tableName,
      recordId: auditLogs.recordId,
      newValues: auditLogs.newValues,
      oldValues: auditLogs.oldValues,
      createdAt: auditLogs.createdAt,
    })
    .from(auditLogs)
    .innerJoin(users, eq(users.id, auditLogs.userId))
    .where(
      and(
        eq(users.role, "admin"),
        notInArray(auditLogs.tableName, SKIP_TABLES),
        sql`coalesce(${auditLogs.newValues}->>'event', '') not in ('logout', 'login')`
      )
    )
    .orderBy(desc(auditLogs.createdAt))
    .limit(limit);
}
