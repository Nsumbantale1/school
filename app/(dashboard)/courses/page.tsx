export const dynamic = "force-dynamic";

import { Suspense } from "react";
import Link from "next/link";
import { Barlow_Condensed } from "next/font/google";
import { db } from "@/lib/db";
import { courses, courseIntakes } from "@/lib/db/schema";
import { eq, sql } from "drizzle-orm";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/page-header";
import { CoursesFolderGrid } from "./_components/courses-folder-grid";
import { PrintButton } from "@/components/print-button";
import { Plus } from "lucide-react";
import { getSessionUser } from "@/lib/auth";
import { canManageCourses } from "@/lib/auth/guards";

const courseDisplay = Barlow_Condensed({
  subsets: ["latin"],
  weight: ["600", "700"],
  variable: "--font-course-display",
});

export default async function CoursesPage() {
  const user = await getSessionUser();

  const data = await db
    .select({
      courseId: courses.courseId,
      courseCode: courses.courseCode,
      courseName: courses.courseName,
      durationWeeks: courses.durationWeeks,
      passingMark: courses.passingMark,
      intakeCount: sql<number>`count(${courseIntakes.intakeId})`.as("intake_count"),
    })
    .from(courses)
    .leftJoin(courseIntakes, eq(courseIntakes.courseId, courses.courseId))
    .where(eq(courses.isActive, true))
    .groupBy(
      courses.courseId,
      courses.courseCode,
      courses.courseName,
      courses.durationWeeks,
      courses.passingMark,
    )
    .orderBy(courses.courseCode);

  const folders = data.map((row) => ({
    ...row,
    intakeCount: Number(row.intakeCount) || 0,
  }));

  return (
    <div className={`space-y-8 ${courseDisplay.variable}`}>
      <PageHeader
        title="Courses"
        description="Open Officers Courses or Other Ranks Courses, then a course folder"
      >
        <PrintButton title="Courses List — School of Field Artillery" />
        {user && canManageCourses(user.role) && (
          <Button asChild>
            <Link href="/courses/new">
              <Plus className="mr-2 h-4 w-4" />
              Add Course
            </Link>
          </Button>
        )}
      </PageHeader>

      <Suspense fallback={null}>
        <CoursesFolderGrid data={folders} groupByRank />
      </Suspense>
    </div>
  );
}
