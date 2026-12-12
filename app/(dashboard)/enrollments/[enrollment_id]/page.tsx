export const dynamic = "force-dynamic";

import { notFound } from "next/navigation";
import Link from "next/link";
import { db } from "@/lib/db";
import {
  enrollments,
  students,
  courses,
  courseIntakes,
  results,
} from "@/lib/db/schema";
import type { Grade } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/status-badge";
import { GradeBadge } from "@/components/grade-badge";
import { PositionBadge } from "@/components/position-badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Pencil, Plus } from "lucide-react";
import { PrintButton } from "@/components/print-button";
import { BackButton } from "@/components/back-button";
import { studentPath } from "@/lib/utils";
import { getSessionUser } from "@/lib/auth";
import { EnrollmentStatusForm } from "../_components/enrollment-status-form";
import { DownloadCertificateButton } from "@/components/download-certificate-button";
import { isEligibleForCertificate } from "@/lib/utils/certificate-data";
import { canManageEnrollments, canManageResults, canEditMarks } from "@/lib/auth/guards";
import { parseBccResults } from "@/lib/utils/bcc-report";
import { FinalCourseReport } from "@/app/(dashboard)/students/[army_number]/_components/final-course-report";
import { getStudentPhotoPath } from "@/lib/utils/student-photo";
import { displayName } from "@/lib/utils/display-name";

export default async function EnrollmentDetailPage({
  params,
}: {
  params: Promise<{ enrollment_id: string }>;
}) {
  const { enrollment_id } = await params;
  const enrollmentId = parseInt(enrollment_id);
  type EnrollmentResult = {
    resultId: number;
    subjectName: string;
    marksObtained: string;
    maxMarks: string;
    grade: string | null;
    remarks: string | null;
    createdAt: Date;
  };

  const [user, enrollmentData, enrollmentResults] = await Promise.all([
    getSessionUser(),
    db
      .select({
      enrollmentId: enrollments.enrollmentId,
      studentArmyNumber: enrollments.studentArmyNumber,
      fullName: students.fullName,
      currentRank: students.rank,
      rankAtEnrollment: enrollments.rankAtEnrollment,
      unitAtEnrollment: enrollments.unitAtEnrollment,
      currentUnit: students.unit,
      intakeId: enrollments.intakeId,
      intakeNumber: courseIntakes.intakeNumber,
      startDate: courseIntakes.startDate,
      endDate: courseIntakes.endDate,
      courseId: courses.courseId,
      courseCode: courses.courseCode,
      courseName: courses.courseName,
      passingMark: courses.passingMark,
      status: enrollments.status,
      ceasedAt: enrollments.ceasedAt,
      averageMarks: enrollments.averageMarks,
      grade: enrollments.grade,
      position: enrollments.position,
      createdAt: enrollments.createdAt,
    })
    .from(enrollments)
    .innerJoin(students, eq(enrollments.studentArmyNumber, students.armyNumber))
    .innerJoin(courseIntakes, eq(enrollments.intakeId, courseIntakes.intakeId))
    .innerJoin(courses, eq(courseIntakes.courseId, courses.courseId))
    .where(eq(enrollments.enrollmentId, enrollmentId)),
    db
      .select({
        resultId: results.resultId,
        subjectName: results.subjectName,
        marksObtained: results.marksObtained,
        maxMarks: results.maxMarks,
        grade: results.grade,
        remarks: results.remarks,
        createdAt: results.createdAt,
      })
      .from(results)
      .where(eq(results.enrollmentId, enrollmentId))
      .orderBy(results.resultId)
      .catch((error): EnrollmentResult[] => {
        console.error("Failed to load enrollment results:", {
          enrollmentId,
          error,
        });
        return [];
      }),
  ]);
  const isAdmin = user?.role === "admin";

  const enrollment = enrollmentData[0];
  if (!enrollment) notFound();

  const certEligibility = isEligibleForCertificate(
    enrollment.status,
    enrollment.grade,
    enrollment.averageMarks,
    enrollment.passingMark
  );
  const canIssueCert =
    user && canManageResults(user.role) && certEligibility.eligible;
  const canEdit = user && canManageEnrollments(user.role);

  const bccReport = parseBccResults(enrollmentResults);
  const photoPath = await getStudentPhotoPath(enrollment.studentArmyNumber);

  return (
    <div className="space-y-6">
      <PageHeader
        title={
          bccReport
            ? `Final Course Report — ${enrollment.rankAtEnrollment} ${displayName(enrollment.fullName, enrollment.courseCode, enrollment.courseName, enrollment.rankAtEnrollment)}`
            : `Enrollment #${enrollment.enrollmentId}`
        }
        description={`${enrollment.rankAtEnrollment} ${displayName(enrollment.fullName, enrollment.courseCode, enrollment.courseName, enrollment.rankAtEnrollment)} — ${enrollment.courseCode}`}
      >
        <PrintButton
          title={`Enrollment #${enrollment.enrollmentId} — ${enrollment.courseCode}`}
        />
        {canEdit && (
          <Button variant="outline" asChild>
            <Link href={`/enrollments/${enrollmentId}/edit`}>
              <Pencil className="mr-2 h-4 w-4" />
              Edit
            </Link>
          </Button>
        )}
        {canIssueCert && (
          <DownloadCertificateButton enrollmentId={enrollmentId} />
        )}
        <Button variant="outline" asChild>
          <Link href="/enrollments">All Enrollments</Link>
        </Button>
        <BackButton fallbackHref="/enrollments" />
      </PageHeader>

      {bccReport && (
        <FinalCourseReport
          forceNo={enrollment.studentArmyNumber}
          rank={enrollment.rankAtEnrollment}
          fullName={enrollment.fullName}
          unit={enrollment.unitAtEnrollment ?? enrollment.currentUnit}
          courseCode={enrollment.courseCode}
          courseName={enrollment.courseName}
          intakeNumber={enrollment.intakeNumber}
          commenced={enrollment.startDate}
          completed={enrollment.endDate}
          position={enrollment.position}
          photoPath={photoPath}
          averageMarks={enrollment.averageMarks}
          report={bccReport}
        />
      )}

      <div className={`grid gap-4 lg:grid-cols-2 ${bccReport ? "print:hidden" : ""}`}>
        <Card>
          <CardHeader>
            <CardTitle>Enrollment Details</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <dt className="font-medium text-muted-foreground">Student</dt>
                <dd>
                  <Link
                    href={studentPath(enrollment.studentArmyNumber)}
                    className="hover:underline"
                  >
                    {enrollment.rankAtEnrollment}{" "}
                    <span className="tracking-wide">
                      {displayName(
                        enrollment.fullName,
                        enrollment.courseCode,
                        enrollment.courseName,
                        enrollment.rankAtEnrollment
                      )}
                    </span>
                  </Link>
                </dd>
              </div>
              <div>
                <dt className="font-medium text-muted-foreground">
                  Rank at course
                </dt>
                <dd>{enrollment.rankAtEnrollment}</dd>
              </div>
              {enrollment.currentRank !== enrollment.rankAtEnrollment && (
                <div>
                  <dt className="font-medium text-muted-foreground">
                    Current rank
                  </dt>
                  <dd>{enrollment.currentRank}</dd>
                </div>
              )}
              {enrollment.unitAtEnrollment && (
                <div>
                  <dt className="font-medium text-muted-foreground">Unit then</dt>
                  <dd>{enrollment.unitAtEnrollment}</dd>
                </div>
              )}
              <div>
                <dt className="font-medium text-muted-foreground">
                  Army Number
                </dt>
                <dd className="font-mono">{enrollment.studentArmyNumber}</dd>
              </div>
              <div>
                <dt className="font-medium text-muted-foreground">Course</dt>
                <dd>
                  <Link
                    href={`/courses/${enrollment.courseId}`}
                    className="hover:underline"
                  >
                    {enrollment.courseCode} — {enrollment.courseName}
                  </Link>
                </dd>
              </div>
              <div>
                <dt className="font-medium text-muted-foreground">Intake</dt>
                <dd>
                  <Link
                    href={`/intakes/${enrollment.intakeId}`}
                    className="hover:underline"
                  >
                    {enrollment.intakeNumber}
                  </Link>
                </dd>
              </div>
              <div>
                <dt className="font-medium text-muted-foreground">Status</dt>
                <dd>
                  <StatusBadge status={enrollment.status ?? "enrolled"} />
                </dd>
              </div>
              <div>
                <dt className="font-medium text-muted-foreground">
                  Enrolled Date
                </dt>
                <dd>{new Date(enrollment.createdAt).toLocaleDateString()}</dd>
              </div>
              {enrollment.ceasedAt && (
                <div>
                  <dt className="font-medium text-muted-foreground">
                    Ceased Training
                  </dt>
                  <dd>
                    {new Date(enrollment.ceasedAt).toLocaleDateString("en-GB", {
                      day: "numeric",
                      month: "long",
                      year: "numeric",
                    })}
                  </dd>
                </div>
              )}
            </dl>
          </CardContent>
        </Card>

        {isAdmin && (
          <Card>
            <CardHeader>
              <CardTitle>Update Status</CardTitle>
            </CardHeader>
            <CardContent>
              <EnrollmentStatusForm
                enrollmentId={enrollmentId}
                currentStatus={enrollment.status ?? "enrolled"}
                ceasedAt={
                  enrollment.ceasedAt
                    ? enrollment.ceasedAt.toISOString()
                    : null
                }
              />
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <CardTitle>Performance Summary</CardTitle>
            {canEdit && (
              <Button variant="outline" size="sm" asChild>
                <Link href={`/enrollments/${enrollmentId}/edit`}>
                  <Pencil className="mr-1.5 h-3.5 w-3.5" />
                  Edit
                </Link>
              </Button>
            )}
          </CardHeader>
          <CardContent>
            <dl className="grid grid-cols-2 gap-4 text-sm sm:grid-cols-3">
              <div>
                <dt className="font-medium text-muted-foreground">
                  Average Marks
                </dt>
                <dd className="text-lg font-semibold">
                  {enrollment.averageMarks
                    ? `${parseFloat(enrollment.averageMarks).toFixed(1)}%`
                    : "—"}
                </dd>
              </div>
              <div>
                <dt className="font-medium text-muted-foreground">Grade</dt>
                <dd>
                  {enrollment.grade ? (
                    <GradeBadge grade={enrollment.grade as Grade | null} />
                  ) : (
                    "—"
                  )}
                </dd>
              </div>
              <div>
                <dt className="font-medium text-muted-foreground">
                  Position in Class
                </dt>
                <dd>
                  {enrollment.position != null ? (
                    <PositionBadge position={enrollment.position} />
                  ) : (
                    "—"
                  )}
                </dd>
              </div>
            </dl>
          </CardContent>
        </Card>
      </div>

      {!bccReport && (
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Results ({enrollmentResults.length})</CardTitle>
          {user && canEditMarks(user.role) && (
            <Button asChild size="sm">
              <Link href={`/results/new?enrollmentId=${enrollmentId}`}>
                <Plus className="mr-2 h-4 w-4" />
                Add Result
              </Link>
            </Button>
          )}
        </CardHeader>
        <CardContent>
          {enrollmentResults.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-4">
              No results recorded for this enrollment.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Subject</TableHead>
                  <TableHead>Marks</TableHead>
                  <TableHead>Percentage</TableHead>
                  <TableHead>Grade</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {enrollmentResults.map((r) => {
                  const percentage =
                    Number(r.maxMarks) > 0
                      ? (Number(r.marksObtained) / Number(r.maxMarks)) * 100
                      : 0;
                  return (
                    <TableRow key={r.resultId}>
                      <TableCell className="font-medium">
                        {r.subjectName}
                      </TableCell>
                      <TableCell>
                        {r.marksObtained}/{r.maxMarks}
                      </TableCell>
                      <TableCell>{percentage.toFixed(1)}%</TableCell>
                      <TableCell>
                        {r.grade ? <GradeBadge grade={r.grade as Grade | null} /> : "—"}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
      )}
    </div>
  );
}
