export const dynamic = "force-dynamic";

import Link from "next/link";
import { db } from "@/lib/db";
import {
  results,
  enrollments,
  students,
  courseIntakes,
  courses,
  users,
} from "@/lib/db/schema";
import { and, desc, eq, ilike, or, sql } from "drizzle-orm";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/page-header";
import { ResultsTable, type ResultRow } from "./_components/results-table";
import { PrintButton } from "@/components/print-button";
import { ListPager } from "@/components/list-pager";
import { ClipboardCheck, Plus, Upload } from "lucide-react";
import { getSessionUser } from "@/lib/auth";
import { canEditMarks, canEditMarksForCourse } from "@/lib/auth/guards";
import { openChangesForResults } from "@/lib/utils/result-changes";
import { oneParam, pageWindow, readPageParams, safeLike } from "@/lib/list-page";

export default async function ResultsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const raw = await searchParams;
  const pageParams = readPageParams(raw);
  const filters = {
    q: pageParams.q,
    course: oneParam(raw.course),
    unit: oneParam(raw.unit),
    grade: oneParam(raw.grade),
    below: oneParam(raw.below),
    page: String(pageParams.page),
    all: pageParams.all ? "1" : "",
  };

  const user = await getSessionUser();
  const conditions = [];
  if (filters.course) conditions.push(eq(courses.courseCode, filters.course));
  if (filters.unit) conditions.push(eq(students.unit, filters.unit));
  if (filters.grade === "A" || filters.grade === "B" || filters.grade === "C" || filters.grade === "D" || filters.grade === "F") {
    conditions.push(eq(results.grade, filters.grade));
  }
  const below = Number(filters.below);
  if (filters.below && Number.isFinite(below)) {
    conditions.push(
      sql`cast(${results.marksObtained} as numeric) / nullif(cast(${results.maxMarks} as numeric), 0) * 100 < ${below}`,
    );
  }
  const like = safeLike(filters.q);
  if (like) {
    const pattern = `%${like}%`;
    conditions.push(
      or(
        ilike(students.fullName, pattern),
        ilike(students.armyNumber, pattern),
        ilike(enrollments.rankAtEnrollment, pattern),
        ilike(students.unit, pattern),
        ilike(courses.courseCode, pattern),
        ilike(courseIntakes.intakeNumber, pattern),
        ilike(results.subjectName, pattern),
      )!,
    );
  }
  const where = conditions.length ? and(...conditions) : undefined;

  let data: ResultRow[] = [];
  let total = 0;
  let window = pageWindow(0, 1, false);
  let courseOptions: string[] = [];
  let unitOptions: string[] = [];
  let gradeOptions: string[] = [];

  try {
    const [countRows, courseRows, unitRows, gradeRows] = await Promise.all([
      db
        .select({ count: sql<number>`count(*)` })
        .from(results)
        .innerJoin(enrollments, eq(results.enrollmentId, enrollments.enrollmentId))
        .innerJoin(students, eq(enrollments.studentArmyNumber, students.armyNumber))
        .innerJoin(courseIntakes, eq(enrollments.intakeId, courseIntakes.intakeId))
        .innerJoin(courses, eq(courseIntakes.courseId, courses.courseId))
        .where(where),
      db.selectDistinct({ courseCode: courses.courseCode }).from(courses).orderBy(courses.courseCode),
      db.selectDistinct({ unit: students.unit }).from(students).orderBy(students.unit),
      db.selectDistinct({ grade: results.grade }).from(results).orderBy(results.grade),
    ]);
    total = Number(countRows[0]?.count ?? 0);
    window = pageWindow(total, pageParams.page, pageParams.all);
    courseOptions = courseRows.map((row) => row.courseCode);
    unitOptions = unitRows.map((row) => row.unit).filter((unit): unit is string => !!unit);
    gradeOptions = gradeRows.map((row) => row.grade).filter((grade): grade is NonNullable<typeof grade> => !!grade);

    const query = db
      .select({
        resultId: results.resultId,
        studentArmyNumber: students.armyNumber,
        fullName: students.fullName,
        unit: students.unit,
        rank: enrollments.rankAtEnrollment,
        courseId: courseIntakes.courseId,
        courseCode: courses.courseCode,
        intakeNumber: courseIntakes.intakeNumber,
        subjectName: results.subjectName,
        marksObtained: results.marksObtained,
        maxMarks: results.maxMarks,
        grade: results.grade,
        enteredByName: users.name,
      })
      .from(results)
      .innerJoin(enrollments, eq(results.enrollmentId, enrollments.enrollmentId))
      .innerJoin(students, eq(enrollments.studentArmyNumber, students.armyNumber))
      .innerJoin(courseIntakes, eq(enrollments.intakeId, courseIntakes.intakeId))
      .innerJoin(courses, eq(courseIntakes.courseId, courses.courseId))
      .leftJoin(users, eq(results.enteredBy, users.id))
      .where(where)
      .orderBy(desc(results.createdAt));
    const rows = window.limit == null ? await query : await query.limit(window.limit).offset(window.offset);
    const openChanges = await openChangesForResults(rows.map((row) => row.resultId));
    data = rows.map(({ courseId, ...row }) => ({
      ...row,
      canRequestChange: !!user && canEditMarksForCourse(user, courseId),
      pendingChange: openChanges.get(row.resultId) ?? null,
    }));
  } catch (error) {
    console.error("Failed to load results page data:", error);
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Results" description="Student exam and assessment results">
        <PrintButton title="Results — School of Field Artillery" />
        {user && user.role !== "viewer" && (
          <Button variant="outline" asChild>
            <Link href="/results/changes">
              <ClipboardCheck className="mr-2 h-4 w-4" />
              Result changes
            </Link>
          </Button>
        )}
        {user && canEditMarks(user.role) && (
          <>
            <Button variant="outline" asChild>
              <Link href="/results/import">
                <Upload className="mr-2 h-4 w-4" />
                Import Excel/CSV
              </Link>
            </Button>
            <Button asChild>
              <Link href="/results/new">
                <Plus className="mr-2 h-4 w-4" />
                Add Result
              </Link>
            </Button>
          </>
        )}
      </PageHeader>
      <ResultsTable
        data={data}
        courses={courseOptions}
        units={unitOptions}
        grades={gradeOptions}
        filters={filters}
      />
      <ListPager
        path="/results"
        params={{
          q: filters.q,
          course: filters.course,
          unit: filters.unit,
          grade: filters.grade,
          below: filters.below,
          all: filters.all,
        }}
        page={window.page}
        pages={window.pages}
        total={total}
        shown={data.length}
        all={pageParams.all}
      />
    </div>
  );
}
