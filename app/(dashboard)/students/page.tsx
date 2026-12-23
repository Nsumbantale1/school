export const dynamic = "force-dynamic";

import Link from "next/link";
import { db } from "@/lib/db";
import { students, enrollments, courseIntakes, courses } from "@/lib/db/schema";
import { and, eq, ilike, inArray, or, sql } from "drizzle-orm";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/page-header";
import { StudentsTable } from "./_components/students-table";
import { PrintButton } from "@/components/print-button";
import { ListPager } from "@/components/list-pager";
import { Plus } from "lucide-react";
import { getSessionUser } from "@/lib/auth";
import { canManageStudents } from "@/lib/auth/guards";
import { getStudentPhotoPathMap } from "@/lib/utils/student-photo";
import { nameMatchesQuery, nameOrderForCourses } from "@/lib/utils/display-name";
import { oneParam, pageWindow, readPageParams, safeLike } from "@/lib/list-page";

export default async function StudentsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const raw = await searchParams;
  const pageParams = readPageParams(raw);
  const filters = {
    q: pageParams.q,
    gender: oneParam(raw.gender),
    rank: oneParam(raw.rank),
    unit: oneParam(raw.unit),
    course: oneParam(raw.course),
    intake: oneParam(raw.intake),
    page: String(pageParams.page),
    all: pageParams.all ? "1" : "",
  };

  const conditions = [eq(students.isActive, true)];
  if (filters.gender === "male" || filters.gender === "female") {
    conditions.push(eq(students.gender, filters.gender));
  }
  if (filters.rank) conditions.push(eq(students.rank, filters.rank));
  if (filters.unit) conditions.push(eq(students.unit, filters.unit));
  const like = safeLike(filters.q);
  if (like) {
    const pattern = `%${like}%`;
    const compact = like.replace(/\s+/g, "");
    const tokens = like
      .toLowerCase()
      .split(/\s+/)
      .filter((token) => token.length >= 2);
    conditions.push(
      or(
        ilike(students.fullName, pattern),
        ilike(students.armyNumber, pattern),
        ilike(students.rank, pattern),
        ilike(students.unit, pattern),
        sql`replace(${students.armyNumber}, ' ', '') ilike ${`%${compact}%`}`,
        ...tokens.map((token) => ilike(students.fullName, `%${token}%`)),
      )!,
    );
  }
  const courseId = Number(filters.course);
  if (Number.isFinite(courseId) && courseId > 0) {
    conditions.push(sql`exists (
      select 1 from enrollments e
      inner join course_intakes ci on ci.intake_id = e.intake_id
      where e.student_army_number = ${students.armyNumber}
        and ci.course_id = ${courseId}
    )`);
  }
  const intakeId = Number(filters.intake);
  if (Number.isFinite(intakeId) && intakeId > 0) {
    conditions.push(sql`exists (
      select 1 from enrollments e
      where e.student_army_number = ${students.armyNumber}
        and e.intake_id = ${intakeId}
    )`);
  }
  const where = and(...conditions);

  const studentColumns = {
    armyNumber: students.armyNumber,
    fullName: students.fullName,
    rank: students.rank,
    gender: students.gender,
    unit: students.unit,
    phone: students.phone,
    isActive: students.isActive,
  };
  const pageGuess = pageWindow(Number.MAX_SAFE_INTEGER, pageParams.page, pageParams.all);

  const [user, countRows, rankRows, unitRows, courseRows, intakeRows, studentRows] = await Promise.all([
    getSessionUser(),
    like
      ? Promise.resolve([{ count: 0 }])
      : db.select({ count: sql<number>`count(*)` }).from(students).where(where),
    db.selectDistinct({ rank: students.rank }).from(students).where(eq(students.isActive, true)).orderBy(students.rank),
    db.selectDistinct({ unit: students.unit }).from(students).where(eq(students.isActive, true)).orderBy(students.unit),
    db
      .select({
        courseId: courses.courseId,
        courseCode: courses.courseCode,
        courseName: courses.courseName,
      })
      .from(courses)
      .where(eq(courses.isActive, true))
      .orderBy(courses.courseName),
    db
      .select({
        intakeId: courseIntakes.intakeId,
        intakeNumber: courseIntakes.intakeNumber,
        courseId: courseIntakes.courseId,
      })
      .from(courseIntakes)
      .orderBy(courseIntakes.intakeNumber),
    like || pageParams.all
      ? db.select(studentColumns).from(students).where(where).orderBy(students.fullName)
      : db
          .select(studentColumns)
          .from(students)
          .where(where)
          .orderBy(students.fullName)
          .limit(pageGuess.limit ?? 50)
          .offset(pageGuess.offset),
  ]);

  const searched = like
    ? studentRows.filter(
        (student) =>
          nameMatchesQuery(student.fullName, filters.q, student.armyNumber) ||
          student.rank.toLowerCase().includes(filters.q.toLowerCase()) ||
          (student.unit ?? "").toLowerCase().includes(filters.q.toLowerCase()),
      )
    : null;
  const total = searched ? searched.length : Number(countRows[0]?.count ?? 0);
  const window = pageWindow(total, pageParams.page, pageParams.all);
  let data = searched
    ? window.limit == null
      ? searched
      : searched.slice(window.offset, window.offset + window.limit)
    : studentRows;
  if (!like && !pageParams.all && window.page !== pageParams.page) {
    data = await db
      .select(studentColumns)
      .from(students)
      .where(where)
      .orderBy(students.fullName)
      .limit(window.limit ?? 50)
      .offset(window.offset);
  }

  const armyNumbers = data.map((student) => student.armyNumber);
  const [enrollmentRows, photoMap] = await Promise.all([
    armyNumbers.length === 0
      ? Promise.resolve([])
      : db
          .select({
            studentArmyNumber: enrollments.studentArmyNumber,
            courseCode: courses.courseCode,
            courseName: courses.courseName,
          })
          .from(enrollments)
          .innerJoin(courseIntakes, eq(enrollments.intakeId, courseIntakes.intakeId))
          .innerJoin(courses, eq(courseIntakes.courseId, courses.courseId))
          .where(inArray(enrollments.studentArmyNumber, armyNumbers)),
    getStudentPhotoPathMap(armyNumbers),
  ]);

  const coursesByStudent = new Map<string, { courseCode: string; courseName: string }[]>();
  for (const row of enrollmentRows) {
    const list = coursesByStudent.get(row.studentArmyNumber) ?? [];
    list.push({ courseCode: row.courseCode, courseName: row.courseName });
    coursesByStudent.set(row.studentArmyNumber, list);
  }

  const tableData = data.map((student) => ({
    ...student,
    photoPath: photoMap.get(student.armyNumber) ?? null,
    nameOrder: nameOrderForCourses(coursesByStudent.get(student.armyNumber) ?? [], student.rank),
  }));

  const linkParams = {
    q: filters.q,
    gender: filters.gender,
    rank: filters.rank,
    unit: filters.unit,
    course: filters.course,
    intake: filters.intake,
    all: filters.all,
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Students" description="Manage student records">
        <PrintButton title="Student List — School of Field Artillery" />
        {user && canManageStudents(user.role) && (
          <Button asChild>
            <Link href="/students/new">
              <Plus className="mr-2 h-4 w-4" />
              Add Student
            </Link>
          </Button>
        )}
      </PageHeader>
      <StudentsTable
        data={tableData}
        courses={courseRows}
        intakes={intakeRows}
        ranks={rankRows.map((row) => row.rank)}
        units={unitRows.map((row) => row.unit).filter((unit): unit is string => !!unit)}
        filters={filters}
      />
      <ListPager
        path="/students"
        params={linkParams}
        page={window.page}
        pages={window.pages}
        total={total}
        shown={tableData.length}
        all={pageParams.all}
      />
    </div>
  );
}
