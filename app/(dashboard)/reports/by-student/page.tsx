export const dynamic = "force-dynamic";

import { db } from "@/lib/db";
import { students, enrollments, courseIntakes, courses } from "@/lib/db/schema";
import { and, eq, ilike, inArray, or, sql } from "drizzle-orm";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Search } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { studentPath } from "@/lib/utils";
import {
  displayName,
  nameMatchesQuery,
  nameOrderForCourses,
} from "@/lib/utils/display-name";

interface PageProps {
  searchParams: Promise<{ q?: string }>;
}

export default async function ByStudentReportPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const query = params.q?.trim();

  let searchResults: Array<{
    armyNumber: string;
    fullName: string;
    rank: string;
    unit: string | null;
  }> = [];

  if (query && query.length >= 2) {
    const safeQuery = query.replace(/[%_]/g, "").trim();
    const searchPattern = `%${safeQuery}%`;
    const compact = safeQuery.replace(/\s+/g, "");
    const longTokens = safeQuery
      .toLowerCase()
      .split(/\s+/)
      .filter((token) => token.length >= 3);
    const candidates = await db
      .select({
        armyNumber: students.armyNumber,
        fullName: students.fullName,
        rank: students.rank,
        unit: students.unit,
      })
      .from(students)
      .where(
        and(
          eq(students.isActive, true),
          or(
            ilike(students.armyNumber, searchPattern),
            sql`replace(${students.armyNumber}, ' ', '') ilike ${`%${compact}%`}`,
            ilike(students.fullName, searchPattern),
            ilike(students.rank, searchPattern),
            ...longTokens.map((token) => ilike(students.fullName, `%${token}%`)),
          ),
        ),
      )
      .orderBy(students.fullName)
      .limit(200);

    const lowerQuery = query.toLowerCase();
    const matched = candidates.filter(
      (s) =>
        nameMatchesQuery(s.fullName, query, s.armyNumber) ||
        s.rank.toLowerCase().includes(lowerQuery)
    );
    const armyNumbers = matched.map((student) => student.armyNumber);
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
      list.push(row);
      coursesByStudent.set(row.armyNumber, list);
    }
    searchResults = matched.map((student) => ({
      ...student,
      fullName: displayName(
        student.fullName,
        nameOrderForCourses(
          coursesByStudent.get(student.armyNumber) ?? [],
          student.rank
        )
      ),
    }));
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Report by Student"
        description="Search for a student and open their full Student Training Record (STR)"
      />

      {/* Search Form */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Search Student</CardTitle>
        </CardHeader>
        <CardContent>
          <form className="flex gap-4">
            <div className="flex-1">
              <Input
                name="q"
                placeholder="Enter army number or student name..."
                defaultValue={query ?? ""}
              />
            </div>
            <Button type="submit">
              <Search className="mr-2 h-4 w-4" />
              Search
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Search Results */}
      {query && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Search Results {searchResults.length > 0 && `(${searchResults.length})`}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {searchResults.length === 0 ? (
              <p className="text-muted-foreground text-center py-8">
                No students found matching &quot;{query}&quot;
              </p>
            ) : (
              <div className="space-y-2">
                {searchResults.map((student) => (
                  <div
                    key={student.armyNumber}
                    className="flex items-center justify-between p-4 rounded-lg border"
                  >
                    <div>
                      <p className="font-medium">
                        {student.rank} {student.fullName}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {student.armyNumber}
                        {student.unit && ` | ${student.unit}`}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <Button variant="outline" size="sm" asChild>
                        <Link href={studentPath(student.armyNumber, "/service-record")}>
                          STR
                        </Link>
                      </Button>
                      <Button variant="ghost" size="sm" asChild>
                        <Link href={studentPath(student.armyNumber)}>
                          View Profile
                        </Link>
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {!query && (
        <Card>
          <CardContent className="py-12 text-center">
            <Search className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
            <p className="text-muted-foreground">
              Enter an army number or student name to search
            </p>
            <p className="text-sm text-muted-foreground mt-2">
              Results will show the student&apos;s complete course history and performance
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
