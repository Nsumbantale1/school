import { fmtScore, parseBccRemarks } from "./bcc-report";
import type {
  ServiceRecordEnrollment,
  ServiceRecordSubject,
  StudentServiceRecord,
} from "./student-service-record";

export type ReadableSubjectMarks = {
  subjectName: string;
  theory: string;
  practical: string;
  total: string;
  weight: string;
  grade: string;
  remarks: string;
};

export type CourseMarkSummary = {
  courseGrade: string | null;
  courseRemarks: string | null;
};

function plainRemarks(remarks: string | null): string {
  const text = remarks?.trim() ?? "";
  if (!text || text.startsWith("BCC1:")) return "—";
  return text;
}

/** Turn a stored result into separate readable mark fields. Missing values stay blank. */
export function readableSubjectMarks(subject: ServiceRecordSubject): ReadableSubjectMarks {
  const meta = parseBccRemarks(subject.remarks);
  if (meta) {
    return {
      subjectName: subject.subjectName,
      theory: fmtScore(meta.theory, 1),
      practical: fmtScore(meta.practical, 1),
      total: fmtScore(meta.total, 1),
      weight: fmtScore(meta.weight, Number.isInteger(meta.weight) ? 0 : 1),
      grade: subject.grade?.trim() || "—",
      remarks: meta.courseRemarks.trim() || "—",
    };
  }

  return {
    subjectName: subject.subjectName,
    theory: "—",
    practical: "—",
    total: Number.isFinite(subject.percentage) ? subject.percentage.toFixed(1) : "—",
    weight: "—",
    grade: subject.grade?.trim() || "—",
    remarks: plainRemarks(subject.remarks),
  };
}

export function courseMarkSummary(subjects: ServiceRecordSubject[]): CourseMarkSummary {
  for (const subject of subjects) {
    const meta = parseBccRemarks(subject.remarks);
    if (!meta) continue;
    const courseGrade = meta.courseGrade.trim();
    const courseRemarks = meta.courseRemarks.trim();
    if (courseGrade || courseRemarks) {
      return {
        courseGrade: courseGrade || null,
        courseRemarks: courseRemarks || null,
      };
    }
  }
  return { courseGrade: null, courseRemarks: null };
}

function summarize(enrollments: ServiceRecordEnrollment[]) {
  const passed = enrollments.filter(
    (enrollment) =>
      enrollment.status === "completed" &&
      enrollment.grade &&
      (enrollment.grade === "A" || enrollment.grade === "B" || enrollment.grade === "C")
  ).length;

  return {
    totalCourses: enrollments.length,
    completed: enrollments.filter((enrollment) => enrollment.status === "completed").length,
    passed,
    failed: enrollments.filter((enrollment) => enrollment.status === "failed").length,
    incomplete: enrollments.filter((enrollment) => enrollment.status === "incomplete").length,
    indiscipline: enrollments.filter((enrollment) => enrollment.status === "indiscipline").length,
    enrolled: enrollments.filter((enrollment) => enrollment.status === "enrolled").length,
    inProgress: enrollments.filter((enrollment) => enrollment.status === "in_progress").length,
    withdrawn: enrollments.filter((enrollment) => enrollment.status === "withdrawn").length,
    subjectResults: enrollments.reduce((count, enrollment) => count + enrollment.subjects.length, 0),
  };
}

/** Keep only the chosen enrollments. An empty selection returns no courses. */
export function selectServiceRecordCourses(
  record: StudentServiceRecord,
  enrollmentIds: number[]
): StudentServiceRecord {
  const wanted = new Set(enrollmentIds);
  const enrollments = record.enrollments.filter((enrollment) => wanted.has(enrollment.enrollmentId));
  const selectedKeys = new Set(
    enrollments.map((enrollment) => `${enrollment.courseCode}|${enrollment.intakeNumber}`)
  );

  return {
    ...record,
    summary: summarize(enrollments),
    indisciplineHistory: record.indisciplineHistory.filter((incident) =>
      selectedKeys.has(`${incident.courseCode}|${incident.intakeNumber}`)
    ),
    enrollments,
  };
}
