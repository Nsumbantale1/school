import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

type AttendedCourse = {
  enrollmentId: number;
  courseCode: string;
  courseName: string;
  intakeNumber: string;
  year: number;
  startDate: string;
  endDate: string | null;
  place: string;
  status: string;
};

type Appointment = {
  id: number;
  title: string;
  category: string;
  effectiveDate: string;
  endDate: string | null;
  status: string;
  remarks: string;
};

type Assignment = {
  id: number;
  courseCode: string;
  courseName: string;
  intakeNumber: string | null;
  subjectName: string | null;
  duty: string;
  startsOn: string;
  endsOn: string | null;
};

type Slot = {
  id: number;
  sessionDate: string;
  startsAt: string;
  endsAt: string;
  subjectName: string;
  courseCode: string | null;
};

export function ServiceRecordSections({
  currentAppointment,
  attendedCourses,
  appointments,
  assignments,
  slots,
  today,
}: {
  currentAppointment: string;
  attendedCourses: AttendedCourse[];
  appointments: Appointment[];
  assignments: Assignment[];
  slots: Slot[];
  today: string;
}) {
  const currentAssignments = assignments.filter((item) => item.startsOn <= today && (item.endsOn == null || item.endsOn >= today));
  const teachingCourses = uniqueCourses(currentAssignments);
  const assignedSubjects = [
    ...currentAssignments.map((item) => ({
      key: `assignment-${item.id}`,
      subject: item.subjectName || item.duty,
      course: `${item.courseCode} — ${item.courseName}`,
      when: `${item.startsOn}${item.endsOn ? ` to ${item.endsOn}` : " to present"}`,
    })),
    ...slots
      .filter((slot) => slot.sessionDate >= today)
      .map((slot) => ({
        key: `slot-${slot.id}`,
        subject: slot.subjectName,
        course: slot.courseCode || "No course",
        when: `${slot.sessionDate} ${slot.startsAt}–${slot.endsAt}`,
      })),
  ];

  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <Card>
        <CardHeader className="bg-sidebar text-white"><CardTitle>Courses attended</CardTitle></CardHeader>
        <CardContent className="space-y-3 pt-4">
          {attendedCourses.length === 0 ? (
            <p className="text-sm text-muted-foreground">No course attendance is linked to this army number.</p>
          ) : attendedCourses.map((item) => (
            <div key={item.enrollmentId} className="rounded-xl border bg-muted/40 px-3 py-2.5">
              <p className="font-medium">{item.courseCode} — {item.courseName}</p>
              <p className="text-sm text-muted-foreground">
                {item.place} · {item.year} · Intake {item.intakeNumber} · {item.startDate}{item.endDate ? ` to ${item.endDate}` : ""} · {item.status}
              </p>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="bg-sidebar text-white"><CardTitle>Appointments held</CardTitle></CardHeader>
        <CardContent className="space-y-3 pt-4">
          <div className="rounded-xl border bg-muted/40 px-3 py-2.5">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Current appointment</p>
            <p className="mt-1 font-medium">{currentAppointment || "—"}</p>
          </div>
          {appointments.length === 0 ? (
            <p className="text-sm text-muted-foreground">No earlier appointment history is recorded.</p>
          ) : appointments.map((item) => (
            <div key={item.id} className="rounded-xl border bg-muted/40 px-3 py-2.5">
              <p className="font-medium">{item.title}</p>
              <p className="text-sm text-muted-foreground">{item.effectiveDate}{item.endDate ? ` to ${item.endDate}` : " to present"} · {item.category || "No category"} · {item.status}</p>
              {item.remarks ? <p className="text-sm">{item.remarks}</p> : null}
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="bg-sidebar text-white"><CardTitle>Courses teaching</CardTitle></CardHeader>
        <CardContent className="space-y-3 pt-4">
          {teachingCourses.length === 0 ? (
            <p className="text-sm text-muted-foreground">No current teaching course is recorded.</p>
          ) : teachingCourses.map((item) => (
            <div key={item.key} className="rounded-xl border bg-muted/40 px-3 py-2.5">
              <p className="font-medium">{item.course}</p>
              <p className="text-sm text-muted-foreground">{item.detail}</p>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="bg-sidebar text-white"><CardTitle>Subjects assigned to teach</CardTitle></CardHeader>
        <CardContent className="space-y-3 pt-4">
          {assignedSubjects.length === 0 ? (
            <p className="text-sm text-muted-foreground">No subject assignment is recorded.</p>
          ) : assignedSubjects.map((item) => (
            <div key={item.key} className="rounded-xl border bg-muted/40 px-3 py-2.5">
              <p className="font-medium">{item.subject}</p>
              <p className="text-sm text-muted-foreground">{item.course} · {item.when}</p>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

function uniqueCourses(assignments: Assignment[]) {
  const seen = new Set<string>();
  const rows: { key: string; course: string; detail: string }[] = [];
  for (const item of assignments) {
    const key = `${item.courseCode}-${item.intakeNumber ?? ""}`;
    if (seen.has(key)) continue;
    seen.add(key);
    rows.push({
      key,
      course: `${item.courseCode} — ${item.courseName}`,
      detail: `${item.intakeNumber ? `Intake ${item.intakeNumber} · ` : ""}${item.startsOn}${item.endsOn ? ` to ${item.endsOn}` : " to present"}`,
    });
  }
  return rows;
}
