export const dynamic = "force-dynamic";

import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageHeader } from "@/components/page-header";
import { BackButton } from "@/components/back-button";
import { Textarea } from "@/components/ui/textarea";
import { getSessionUser } from "@/lib/auth";
import { canManageInstructors } from "@/lib/auth/guards";
import { registryStatus } from "@/lib/instructor-management/roster";
import { getInstructorDetail, listCourseOptions } from "@/lib/instructor-management/store";
import {
  addAssignmentAction,
  addAvailabilityAction,
  addPerformanceAction,
  addQualificationAction,
  addTimetableAction,
  removeAssignmentAction,
  removeAvailabilityAction,
  removePerformanceAction,
  removeQualificationAction,
  removeTimetableAction,
} from "../actions";

const TABS = [
  ["record", "Record"],
  ["qualifications", "Qualifications"],
  ["courses", "Courses"],
  ["timetable", "Timetable"],
  ["availability", "Availability"],
  ["workload", "Workload"],
  ["performance", "Performance"],
] as const;

export default async function InstructorProfilePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const [{ id: rawId }, query, user] = await Promise.all([params, searchParams, getSessionUser()]);
  const id = Number(rawId);
  if (!Number.isFinite(id)) notFound();
  const detail = await getInstructorDetail(id);
  if (!detail) notFound();
  const tab = TABS.some(([key]) => key === query.tab) ? query.tab! : "record";
  const canManage = Boolean(user && canManageInstructors(user.role));
  const options = tab === "courses" || tab === "timetable" ? await listCourseOptions() : null;
  const person = detail.profile;

  return (
    <div className="space-y-6">
      <PageHeader title={person.name} description={`${person.rank} · ${person.appointment || "No appointment"}`}>
        <BackButton fallbackHref="/instructors" />
        <Badge variant="secondary">{registryStatus(person)}</Badge>
        {canManage ? <Button asChild><Link href={`/instructors/${id}/edit`}>Edit</Link></Button> : null}
      </PageHeader>
      <nav className="flex flex-wrap gap-2">
        {TABS.map(([key, label]) => (
          <Button key={key} asChild size="sm" variant={tab === key ? "default" : "outline"}>
            <Link href={`/instructors/${id}?tab=${key}`}>{label}</Link>
          </Button>
        ))}
      </nav>
      {tab === "record" ? <RecordTab detail={detail} /> : null}
      {tab === "qualifications" ? <QualificationsTab id={id} detail={detail} canManage={canManage} /> : null}
      {tab === "courses" && options ? <CoursesTab id={id} detail={detail} canManage={canManage} options={options} /> : null}
      {tab === "timetable" && options ? <TimetableTab id={id} detail={detail} canManage={canManage} options={options} /> : null}
      {tab === "availability" ? <AvailabilityTab id={id} detail={detail} canManage={canManage} /> : null}
      {tab === "workload" ? <WorkloadTab detail={detail} /> : null}
      {tab === "performance" ? <PerformanceTab id={id} detail={detail} canManage={canManage} /> : null}
    </div>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className="mt-1 whitespace-pre-wrap text-sm">{value || "—"}</dd>
    </div>
  );
}

function RecordTab({ detail }: { detail: NonNullable<Awaited<ReturnType<typeof getInstructorDetail>>> }) {
  const person = detail.profile;
  return (
    <Card>
      <CardHeader><CardTitle>Personnel record</CardTitle></CardHeader>
      <CardContent>
        <dl className="grid gap-4 sm:grid-cols-2">
          <Field label="Army number" value={person.armyNumber} />
          <Field label="C/NO" value={person.computerNumber} />
          <Field label="Rank" value={person.rank} />
          <Field label="S/NO" value={person.sno} />
          <Field label="Appointment" value={person.appointment} />
          <Field label="Trade" value={person.trade} />
          <Field label="Education" value={person.education} />
          <Field label="Unit" value={person.unit} />
          <Field label="M/S" value={person.maritalStatus} />
          <Field label="Student record" value={person.studentArmyNumber ? `Linked to student ${person.studentArmyNumber}` : "No matching student record"} />
          <Field label="Remarks" value={person.remarks} />
        </dl>
      </CardContent>
    </Card>
  );
}

function QualificationsTab({ id, detail, canManage }: { id: number; detail: NonNullable<Awaited<ReturnType<typeof getInstructorDetail>>>; canManage: boolean }) {
  return (
    <Card>
      <CardHeader><CardTitle>Qualifications</CardTitle></CardHeader>
      <CardContent className="space-y-4">
        {detail.qualifications.length === 0 ? <p className="text-sm text-muted-foreground">No qualifications recorded.</p> : detail.qualifications.map((item) => (
          <div key={item.id} className="flex items-start justify-between gap-3 border-b pb-3">
            <div>
              <p className="font-medium">{item.title}</p>
              <p className="text-sm text-muted-foreground">{[item.institution, item.yearCompleted].filter(Boolean).join(" · ") || item.notes}</p>
            </div>
            {canManage ? (
              <form action={removeQualificationAction}>
                <input type="hidden" name="id" value={item.id} />
                <input type="hidden" name="instructorId" value={id} />
                <Button type="submit" size="sm" variant="ghost">Remove</Button>
              </form>
            ) : null}
          </div>
        ))}
        {canManage ? (
          <form action={addQualificationAction.bind(null, id)} className="grid gap-3 sm:grid-cols-2">
            <Labelled name="title" label="Title" required />
            <Labelled name="institution" label="Institution" />
            <Labelled name="yearCompleted" label="Year" />
            <Labelled name="notes" label="Notes" />
            <Button type="submit">Add qualification</Button>
          </form>
        ) : null}
      </CardContent>
    </Card>
  );
}

function CoursesTab({ id, detail, canManage, options }: { id: number; detail: NonNullable<Awaited<ReturnType<typeof getInstructorDetail>>>; canManage: boolean; options: Awaited<ReturnType<typeof listCourseOptions>> }) {
  return (
    <Card>
      <CardHeader><CardTitle>Course assignments</CardTitle></CardHeader>
      <CardContent className="space-y-4">
        {detail.assignments.length === 0 ? <p className="text-sm text-muted-foreground">No course is assigned.</p> : detail.assignments.map((item) => (
          <div key={item.id} className="flex items-start justify-between gap-3 border-b pb-3 text-sm">
            <p>{item.courseCode} — {item.courseName}{item.intakeNumber ? ` · ${item.intakeNumber}` : ""}{item.subjectName ? ` · ${item.subjectName}` : ""} · {item.startsOn}{item.endsOn ? ` to ${item.endsOn}` : ""}</p>
            {canManage ? (
              <form action={removeAssignmentAction}>
                <input type="hidden" name="id" value={item.id} />
                <input type="hidden" name="instructorId" value={id} />
                <Button type="submit" size="sm" variant="ghost">Remove</Button>
              </form>
            ) : null}
          </div>
        ))}
        {canManage ? (
          <form action={addAssignmentAction.bind(null, id)} className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="courseId">Course</Label>
              <select id="courseId" name="courseId" required className="border-input h-9 w-full rounded-lg border px-2 text-sm">
                <option value="">Select a course</option>
                {options.courses.map((course) => <option key={course.courseId} value={course.courseId}>{course.courseCode} — {course.courseName}</option>)}
              </select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="intakeId">Intake</Label>
              <select id="intakeId" name="intakeId" className="border-input h-9 w-full rounded-lg border px-2 text-sm">
                <option value="">None</option>
                {options.intakes.map((intake) => <option key={intake.intakeId} value={intake.intakeId}>{intake.intakeNumber}</option>)}
              </select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="subjectId">Subject</Label>
              <select id="subjectId" name="subjectId" className="border-input h-9 w-full rounded-lg border px-2 text-sm">
                <option value="">None</option>
                {options.subjects.map((subject) => <option key={subject.subjectId} value={subject.subjectId}>{subject.subjectName}</option>)}
              </select>
            </div>
            <Labelled name="duty" label="Duty" />
            <Labelled name="startsOn" label="Starts" type="date" required />
            <Labelled name="endsOn" label="Ends" type="date" />
            <Button type="submit">Assign course</Button>
          </form>
        ) : null}
      </CardContent>
    </Card>
  );
}

function TimetableTab({ id, detail, canManage, options }: { id: number; detail: NonNullable<Awaited<ReturnType<typeof getInstructorDetail>>>; canManage: boolean; options: Awaited<ReturnType<typeof listCourseOptions>> }) {
  return (
    <Card>
      <CardHeader><CardTitle>Timetable</CardTitle></CardHeader>
      <CardContent className="space-y-4">
        {detail.slots.length === 0 ? <p className="text-sm text-muted-foreground">No lessons scheduled.</p> : detail.slots.map((slot) => (
          <div key={slot.id} className="flex items-start justify-between gap-3 border-b pb-3 text-sm">
            <p>{slot.sessionDate} {slot.startsAt}–{slot.endsAt} · {slot.subjectName}{slot.courseCode ? ` · ${slot.courseCode}` : ""}{slot.venue ? ` · ${slot.venue}` : ""}</p>
            {canManage ? (
              <form action={removeTimetableAction}>
                <input type="hidden" name="id" value={slot.id} />
                <input type="hidden" name="instructorId" value={id} />
                <Button type="submit" size="sm" variant="ghost">Remove</Button>
              </form>
            ) : null}
          </div>
        ))}
        {canManage ? (
          <form action={addTimetableAction.bind(null, id)} className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="courseId">Course</Label>
              <select id="courseId" name="courseId" className="border-input h-9 w-full rounded-lg border px-2 text-sm">
                <option value="">None</option>
                {options.courses.map((course) => <option key={course.courseId} value={course.courseId}>{course.courseCode}</option>)}
              </select>
            </div>
            <Labelled name="subjectName" label="Subject" required />
            <Labelled name="venue" label="Venue" />
            <Labelled name="sessionDate" label="Date" type="date" required />
            <Labelled name="startsAt" label="Starts" type="time" required />
            <Labelled name="endsAt" label="Ends" type="time" required />
            <Button type="submit">Add lesson</Button>
          </form>
        ) : null}
      </CardContent>
    </Card>
  );
}

function AvailabilityTab({ id, detail, canManage }: { id: number; detail: NonNullable<Awaited<ReturnType<typeof getInstructorDetail>>>; canManage: boolean }) {
  return (
    <Card>
      <CardHeader><CardTitle>Availability</CardTitle></CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm">Current standing: {detail.profile.availability === "on_leave" ? "On leave" : "Available"}.</p>
        {detail.periods.map((period) => (
          <div key={period.id} className="flex items-start justify-between gap-3 border-b pb-3 text-sm">
            <p>{period.status === "on_leave" ? "On leave" : "Available"} · {period.startsOn} to {period.endsOn}{period.note ? ` · ${period.note}` : ""}</p>
            {canManage ? (
              <form action={removeAvailabilityAction}>
                <input type="hidden" name="id" value={period.id} />
                <input type="hidden" name="instructorId" value={id} />
                <Button type="submit" size="sm" variant="ghost">Remove</Button>
              </form>
            ) : null}
          </div>
        ))}
        {canManage ? (
          <form action={addAvailabilityAction.bind(null, id)} className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="status">Status</Label>
              <select id="status" name="status" className="border-input h-9 w-full rounded-lg border px-2 text-sm">
                <option value="available">Available</option>
                <option value="on_leave">On leave</option>
              </select>
            </div>
            <Labelled name="note" label="Note" />
            <Labelled name="startsOn" label="Starts" type="date" required />
            <Labelled name="endsOn" label="Ends" type="date" required />
            <Button type="submit">Save period</Button>
          </form>
        ) : null}
      </CardContent>
    </Card>
  );
}

function WorkloadTab({ detail }: { detail: NonNullable<Awaited<ReturnType<typeof getInstructorDetail>>> }) {
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      <Card><CardHeader><CardTitle>Assignments</CardTitle></CardHeader><CardContent className="text-3xl font-semibold">{detail.workload.assignments}</CardContent></Card>
      <Card><CardHeader><CardTitle>Lessons</CardTitle></CardHeader><CardContent className="text-3xl font-semibold">{detail.workload.lessons}</CardContent></Card>
      <Card><CardHeader><CardTitle>Timetable hours</CardTitle></CardHeader><CardContent className="text-3xl font-semibold">{detail.workload.hours}</CardContent></Card>
    </div>
  );
}

function PerformanceTab({ id, detail, canManage }: { id: number; detail: NonNullable<Awaited<ReturnType<typeof getInstructorDetail>>>; canManage: boolean }) {
  return (
    <Card>
      <CardHeader><CardTitle>Performance</CardTitle></CardHeader>
      <CardContent className="space-y-4">
        {detail.reviews.length === 0 ? <p className="text-sm text-muted-foreground">No reviews recorded.</p> : detail.reviews.map((review) => (
          <div key={review.id} className="flex items-start justify-between gap-3 border-b pb-3 text-sm">
            <p>{review.periodLabel} · {review.score}{review.remarks ? ` · ${review.remarks}` : ""}</p>
            {canManage ? (
              <form action={removePerformanceAction}>
                <input type="hidden" name="id" value={review.id} />
                <input type="hidden" name="instructorId" value={id} />
                <Button type="submit" size="sm" variant="ghost">Remove</Button>
              </form>
            ) : null}
          </div>
        ))}
        {canManage ? (
          <form action={addPerformanceAction.bind(null, id)} className="grid gap-3 sm:grid-cols-2">
            <Labelled name="periodLabel" label="Period" required />
            <Labelled name="score" label="Score (0–100)" type="number" required />
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="remarks">Remarks</Label>
              <Textarea id="remarks" name="remarks" />
            </div>
            <Button type="submit">Add review</Button>
          </form>
        ) : null}
      </CardContent>
    </Card>
  );
}

function Labelled({ name, label, type = "text", required }: { name: string; label: string; type?: string; required?: boolean }) {
  return (
    <div className="space-y-2">
      <Label htmlFor={name}>{label}</Label>
      <Input id={name} name={name} type={type} required={required} className="h-9" />
    </div>
  );
}
