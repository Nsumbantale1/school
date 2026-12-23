import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { students, courses, courseIntakes, enrollments } from "@/lib/db/schema";
import { ilike, or, eq, and, sql, inArray } from "drizzle-orm";
import { getSessionUser } from "@/lib/auth";
import { studentPath } from "@/lib/utils";
import { searchSchoolPeople } from "@/lib/instructor-management/store";
import {
  displayName,
  nameMatchesQuery,
  nameOrderForCourses,
} from "@/lib/utils/display-name";

interface SearchResult {
  type: "student" | "course" | "intake" | "instructor" | "personnel";
  id: string;
  title: string;
  subtitle?: string;
  url: string;
}

export async function GET(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const query = request.nextUrl.searchParams.get("q")?.trim();

  if (!query || query.length < 2) {
    return NextResponse.json({ results: [] });
  }

  const safeQuery = query.replace(/[%_]/g, "").trim();
  const searchPattern = `%${safeQuery}%`;
  const prefixPattern = `${safeQuery}%`;
  const compact = safeQuery.replace(/\s+/g, "");
  const longTokens = safeQuery
    .toLowerCase()
    .split(/\s+/)
    .filter((token) => token.length >= 3);
  const results: SearchResult[] = [];

  try {
    // Search the stored name, the short form shown in lists (EM PETER),
    // the army number with or without spaces, and rank.
    const nameClauses = [
      ilike(students.armyNumber, searchPattern),
      sql`replace(${students.armyNumber}, ' ', '') ilike ${`%${compact}%`}`,
      ilike(students.fullName, searchPattern),
      ilike(students.rank, searchPattern),
      ...longTokens.map((token) => ilike(students.fullName, `%${token}%`)),
    ];

    const candidateStudentsPromise = db
      .select({
        armyNumber: students.armyNumber,
        fullName: students.fullName,
        rank: students.rank,
        unit: students.unit,
      })
      .from(students)
      .where(and(eq(students.isActive, true), or(...nameClauses)))
      .orderBy(
        sql`case
          when ${students.fullName} ilike ${prefixPattern} then 0
          when ${students.armyNumber} ilike ${prefixPattern} then 1
          else 2
        end`,
        students.fullName
      )
      .limit(400);

    const matchingCoursesPromise = db
      .select({
        courseId: courses.courseId,
        courseCode: courses.courseCode,
        courseName: courses.courseName,
        durationWeeks: courses.durationWeeks,
      })
      .from(courses)
      .where(
        and(
          eq(courses.isActive, true),
          or(
            ilike(courses.courseCode, searchPattern),
            ilike(courses.courseName, searchPattern)
          )
        )
      )
      .limit(3);

    const matchingIntakesPromise = db
      .select({
        intakeId: courseIntakes.intakeId,
        intakeNumber: courseIntakes.intakeNumber,
        year: courseIntakes.year,
        courseCode: courses.courseCode,
        courseName: courses.courseName,
      })
      .from(courseIntakes)
      .innerJoin(courses, eq(courseIntakes.courseId, courses.courseId))
      .where(
        and(
          eq(courseIntakes.isActive, true),
          or(
            ilike(courseIntakes.intakeNumber, searchPattern),
            ilike(courses.courseCode, searchPattern)
          )
        )
      )
      .limit(3);

    const [candidateStudents, matchingCourses, matchingIntakes, schoolPeople] = await Promise.all([
      candidateStudentsPromise,
      matchingCoursesPromise,
      matchingIntakesPromise,
      searchSchoolPeople(safeQuery),
    ]);

    const personnelArmy = new Set(
      [...schoolPeople.instructors, ...schoolPeople.others].map((row) =>
        row.armyNumber.replace(/\s+/g, "").toUpperCase(),
      ),
    );
    for (const row of schoolPeople.instructors.slice(0, 6)) {
      results.push({
        type: "instructor",
        id: String(row.id),
        title: `${row.rank} ${row.name}`,
        subtitle: `Instructor · ${row.armyNumber} · ${row.appointment || "No appointment"}`,
        url: `/instructors/${row.id}`,
      });
    }
    for (const row of schoolPeople.others.slice(0, 6)) {
      results.push({
        type: "personnel",
        id: String(row.id),
        title: `${row.rank} ${row.name}`,
        subtitle: `Others · ${row.armyNumber} · ${row.appointment || "No appointment"}`,
        url: `/instructors/others/${row.id}`,
      });
    }

    const lowered = safeQuery.toLowerCase();
    const matchingStudents = candidateStudents
      .filter(
        (student) =>
          nameMatchesQuery(student.fullName, safeQuery, student.armyNumber) ||
          student.rank.toLowerCase().includes(lowered)
      )
      .sort((a, b) => {
        const shortHit = (name: string) =>
          displayName(name, "initials-first").toLowerCase().includes(lowered) ||
          displayName(name, "surname-first").toLowerCase().includes(lowered);
        const rank = Number(shortHit(b.fullName)) - Number(shortHit(a.fullName));
        if (rank !== 0) return rank;
        return a.fullName.localeCompare(b.fullName);
      })
      .slice(0, 8);

    const armyNumbers = matchingStudents.map((student) => student.armyNumber);
    const courseRows =
      armyNumbers.length === 0
        ? []
        : await db
            .select({
              armyNumber: enrollments.studentArmyNumber,
              courseCode: courses.courseCode,
              courseName: courses.courseName,
            })
            .from(enrollments)
            .innerJoin(
              courseIntakes,
              eq(enrollments.intakeId, courseIntakes.intakeId)
            )
            .innerJoin(courses, eq(courseIntakes.courseId, courses.courseId))
            .where(inArray(enrollments.studentArmyNumber, armyNumbers));
    const coursesByStudent = new Map<
      string,
      { courseCode: string; courseName: string }[]
    >();
    for (const row of courseRows) {
      const list = coursesByStudent.get(row.armyNumber) ?? [];
      list.push({ courseCode: row.courseCode, courseName: row.courseName });
      coursesByStudent.set(row.armyNumber, list);
    }

    for (const student of matchingStudents) {
      if (personnelArmy.has(student.armyNumber.replace(/\s+/g, "").toUpperCase())) continue;
      const details = [
        `Current: ${student.rank}`,
        student.armyNumber,
        student.unit || null,
      ].filter(Boolean);

      results.push({
        type: "student",
        id: student.armyNumber,
        title: displayName(
          student.fullName,
          nameOrderForCourses(
            coursesByStudent.get(student.armyNumber) ?? [],
            student.rank
          )
        ),
        subtitle: details.join(" · "),
        url: studentPath(student.armyNumber),
      });
    }

    for (const course of matchingCourses) {
      results.push({
        type: "course",
        id: String(course.courseId),
        title: course.courseName,
        subtitle: `${course.courseCode} · ${course.durationWeeks} weeks`,
        url: `/courses/${course.courseId}`,
      });
    }

    for (const intake of matchingIntakes) {
      results.push({
        type: "intake",
        id: String(intake.intakeId),
        title: intake.intakeNumber,
        subtitle: `${intake.courseCode} · ${intake.courseName} (${intake.year})`,
        url: `/intakes/${intake.intakeId}`,
      });
    }

    return NextResponse.json({ results });
  } catch (error) {
    console.error("Search error:", error);
    return NextResponse.json(
      { error: "Search failed", results: [] },
      { status: 500 }
    );
  }
}
