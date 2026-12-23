export const dynamic = "force-dynamic";

import Link from "next/link";
import { db } from "@/lib/db";
import { enrollments, students, courseIntakes, courses } from "@/lib/db/schema";
import { and, desc, eq, ilike, or, sql } from "drizzle-orm";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/page-header";
import { EnrollmentsTable } from "./_components/enrollments-table";
import { PrintButton } from "@/components/print-button";
import { ListPager } from "@/components/list-pager";
import { Plus } from "lucide-react";
import { getSessionUser } from "@/lib/auth";
import { canManageEnrollments } from "@/lib/auth/guards";
import { oneParam, pageWindow, readPageParams, safeLike } from "@/lib/list-page";

const SCORE_SQL: Record<string, ReturnType<typeof sql>> = {
  below40: sql`cast(${enrollments.averageMarks} as numeric) < 40`,
  below55: sql`cast(${enrollments.averageMarks} as numeric) < 55`,
  below59: sql`cast(${enrollments.averageMarks} as numeric) < 59`,
  below60: sql`cast(${enrollments.averageMarks} as numeric) < 60`,
  from55: sql`cast(${enrollments.averageMarks} as numeric) >= 55`,
  from60: sql`cast(${enrollments.averageMarks} as numeric) >= 60`,
  from80: sql`cast(${enrollments.averageMarks} as numeric) >= 80`,
};

export default async function EnrollmentsPage({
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
    status: oneParam(raw.status),
    score: oneParam(raw.score),
    below: oneParam(raw.below),
    above: oneParam(raw.above),
    page: String(pageParams.page),
    all: pageParams.all ? "1" : "",
  };

  const conditions = [];
  if (filters.course) conditions.push(eq(courses.courseCode, filters.course));
  if (filters.unit) conditions.push(eq(students.unit, filters.unit));
  if (filters.grade === "A" || filters.grade === "B" || filters.grade === "C" || filters.grade === "D" || filters.grade === "F") {
    conditions.push(eq(enrollments.grade, filters.grade));
  }
  if (
    filters.status === "enrolled" ||
    filters.status === "in_progress" ||
    filters.status === "completed" ||
    filters.status === "failed" ||
    filters.status === "incomplete" ||
    filters.status === "indiscipline" ||
    filters.status === "withdrawn"
  ) {
    conditions.push(eq(enrollments.status, filters.status));
  }
  if (SCORE_SQL[filters.score]) {
    conditions.push(sql`${enrollments.averageMarks} is not null`);
    conditions.push(SCORE_SQL[filters.score]);
  }
  const below = Number(filters.below);
  if (filters.below && Number.isFinite(below)) {
    conditions.push(sql`${enrollments.averageMarks} is not null and cast(${enrollments.averageMarks} as numeric) < ${below}`);
  }
  const above = Number(filters.above);
  if (filters.above && Number.isFinite(above)) {
    conditions.push(sql`${enrollments.averageMarks} is not null and cast(${enrollments.averageMarks} as numeric) >= ${above}`);
  }
  const like = safeLike(filters.q);
  if (like) {
    const pattern = `%${like}%`;
    conditions.push(
      or(
        ilike(students.fullName, pattern),
        ilike(enrollments.studentArmyNumber, pattern),
        ilike(enrollments.rankAtEnrollment, pattern),
        ilike(students.unit, pattern),
        ilike(courses.courseCode, pattern),
        ilike(courses.courseName, pattern),
        ilike(courseIntakes.intakeNumber, pattern),
      )!,
    );
  }
  const where = conditions.length ? and(...conditions) : undefined;

  const base = db
    .select({
      enrollmentId: enrollments.enrollmentId,
      studentArmyNumber: enrollments.studentArmyNumber,
      fullName: students.fullName,
      rank: enrollments.rankAtEnrollment,
      courseCode: courses.courseCode,
      courseName: courses.courseName,
      intakeNumber: courseIntakes.intakeNumber,
      year: courseIntakes.year,
      status: enrollments.status,
      unit: students.unit,
      averageMarks: enrollments.averageMarks,
      grade: enrollments.grade,
      position: enrollments.position,
    })
    .from(enrollments)
    .innerJoin(students, eq(enrollments.studentArmyNumber, students.armyNumber))
    .innerJoin(courseIntakes, eq(enrollments.intakeId, courseIntakes.intakeId))
    .innerJoin(courses, eq(courseIntakes.courseId, courses.courseId));

  const [user, countRows, courseRows, unitRows, gradeRows, statusRows] = await Promise.all([
    getSessionUser(),
    db
      .select({ count: sql<number>`count(*)` })
      .from(enrollments)
      .innerJoin(students, eq(enrollments.studentArmyNumber, students.armyNumber))
      .innerJoin(courseIntakes, eq(enrollments.intakeId, courseIntakes.intakeId))
      .innerJoin(courses, eq(courseIntakes.courseId, courses.courseId))
      .where(where),
    db.selectDistinct({ courseCode: courses.courseCode }).from(courses).orderBy(courses.courseCode),
    db.selectDistinct({ unit: students.unit }).from(students).orderBy(students.unit),
    db.selectDistinct({ grade: enrollments.grade }).from(enrollments).orderBy(enrollments.grade),
    db.selectDistinct({ status: enrollments.status }).from(enrollments).orderBy(enrollments.status),
  ]);

  const total = Number(countRows[0]?.count ?? 0);
  const window = pageWindow(total, pageParams.page, pageParams.all);
  const ordered = base.where(where).orderBy(desc(courseIntakes.year), courseIntakes.intakeNumber);
  const data = window.limit == null ? await ordered : await ordered.limit(window.limit).offset(window.offset);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Enrollments"
        description="Search students by score, unit, course, grade, or name"
      >
        <PrintButton title="Enrollments — School of Field Artillery" />
        {user && canManageEnrollments(user.role) && (
          <Button asChild>
            <Link href="/enrollments/new">
              <Plus className="mr-2 h-4 w-4" />
              New Enrollment
            </Link>
          </Button>
        )}
      </PageHeader>
      <EnrollmentsTable
        data={data}
        courses={courseRows.map((row) => row.courseCode)}
        units={unitRows.map((row) => row.unit).filter((unit): unit is string => !!unit)}
        grades={gradeRows.map((row) => row.grade).filter((grade): grade is NonNullable<typeof grade> => !!grade)}
        statuses={statusRows.map((row) => row.status)}
        filters={filters}
      />
      <ListPager
        path="/enrollments"
        params={{
          q: filters.q,
          course: filters.course,
          unit: filters.unit,
          grade: filters.grade,
          status: filters.status,
          score: filters.score,
          below: filters.below,
          above: filters.above,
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
