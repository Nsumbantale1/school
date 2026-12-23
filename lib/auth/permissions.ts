import type { SessionUser, UserRole } from "./types";

/**
 * Chief Instructor and Commandant see every page an admin sees, read-only.
 * Their only write action is approving certificate requests.
 */
export const VIEW_ALL_ROLES: UserRole[] = ["admin", "chief_instructor", "commandant"];

export function canViewAllRecords(role: UserRole): boolean {
  return VIEW_ALL_ROLES.includes(role);
}

/** Students: admin only can create/edit */
export function canManageStudents(role: UserRole): boolean {
  return role === "admin";
}

/** Instructor records: admin maintains them. Other signed-in roles can read. */
export function canManageInstructors(role: UserRole): boolean {
  return role === "admin";
}

/**
 * SIMDS roles mapped onto the existing login roles.
 * Commandant is Head of School: view dashboard, profiles, reports, statistics.
 * Chief Instructor: registry, qualifications, authorized edits, categories, reports.
 * Admin covers Administration / Personnel Admin and IT Officer / System Administrator.
 */
export function canRegisterInstructors(role: UserRole): boolean {
  return role === "admin";
}

export function canEditInstructorRecords(role: UserRole): boolean {
  return role === "admin" || role === "chief_instructor";
}

export function canChangeInstructorStatus(role: UserRole): boolean {
  return role === "admin";
}

export function canManageInstructorAppointments(role: UserRole): boolean {
  return role === "admin";
}

export function canImportInstructors(role: UserRole): boolean {
  return role === "admin";
}

export function canManageInstructorCategories(role: UserRole): boolean {
  return role === "admin" || role === "chief_instructor";
}

export function canManageInstructorQualifications(role: UserRole): boolean {
  return role === "admin" || role === "chief_instructor";
}

export function canViewInstructorAudit(role: UserRole): boolean {
  return role === "admin";
}

/** Courses: admin only */
export function canManageCourses(role: UserRole): boolean {
  return role === "admin";
}

/** Intakes: admin only */
export function canManageIntakes(role: UserRole): boolean {
  return role === "admin";
}

/** Enrollments: admin only */
export function canManageEnrollments(role: UserRole): boolean {
  return role === "admin";
}

/** Results screens: admin can open them, instructor can enter marks. */
export function canManageResults(role: UserRole): boolean {
  return role === "admin" || role === "instructor";
}

/** Recorded marks and results are entered by the course instructor only. */
export function canEditMarks(role: UserRole): boolean {
  return role === "instructor";
}

export function canEditMarksForCourse(user: SessionUser, courseId: number): boolean {
  return user.role === "instructor" && user.assignedCourseId === courseId;
}

/** Users: admin only */
export function canManageUsers(role: UserRole): boolean {
  return role === "admin";
}

/** Audit Logs: admin only can view */
export function canViewAuditLogs(role: UserRole): boolean {
  return role === "admin";
}

/** Documents: admin only can manage, others can view */
export function canManageDocuments(role: UserRole): boolean {
  return role === "admin";
}

/** Export: admin + instructor can export */
export function canExport(role: UserRole): boolean {
  return role === "admin" || role === "instructor";
}

/** Check if instructor can manage results for a specific course */
export function canManageResultsForCourse(
  user: SessionUser,
  courseId: number
): boolean {
  if (user.role === "admin") return true;
  if (user.role === "instructor" && user.assignedCourseId === courseId) {
    return true;
  }
  return false;
}

/** Admin, or the instructor assigned to this course, runs the intake and weekly tests. */
export function canCoordinateCourse(user: SessionUser, courseId: number): boolean {
  return canManageResultsForCourse(user, courseId);
}

/** Instructor may only touch their assigned course; admin unrestricted. */
export function assertCanAccessCourse(
  user: SessionUser,
  courseId: number
): boolean {
  return canManageResultsForCourse(user, courseId);
}

export function canCreate(role: UserRole): boolean {
  return role === "admin";
}

export function canEdit(role: UserRole): boolean {
  return role === "admin";
}

export function canDelete(role: UserRole): boolean {
  return role === "admin";
}

/** Admin creates / revises certificate print requests */
export function canCreateCertificateRequest(role: UserRole): boolean {
  return role === "admin";
}

export function canApproveCertificateAsChiefInstructor(
  role: UserRole
): boolean {
  return role === "chief_instructor";
}

export function canApproveCertificateAsCommandant(role: UserRole): boolean {
  return role === "commandant";
}

/** View certificate requests / approval queues */
export function canViewCertificateRequests(role: UserRole): boolean {
  return (
    role === "admin" ||
    role === "chief_instructor" ||
    role === "commandant"
  );
}

/** Print/download after dual approval */
export function canPrintApprovedCertificates(role: UserRole): boolean {
  return role === "admin";
}
