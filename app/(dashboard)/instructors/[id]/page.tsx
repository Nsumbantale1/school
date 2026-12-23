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
import { getSessionUser } from "@/lib/auth";
import {
  canChangeInstructorStatus,
  canEditInstructorRecords,
  canManageInstructorAppointments,
  canManageInstructorQualifications,
  canManageInstructors,
} from "@/lib/auth/guards";
import { personnelHeading, registryStatus } from "@/lib/instructor-management/roster";
import { schoolToday, getInstructorDetail, listCategories, listCourseOptions } from "@/lib/instructor-management/store";
import { PersonnelDetails } from "../_components/personnel-details";
import { ServiceRecordSections } from "../_components/service-record-sections";
import { addInstructorAppointmentAction, saveInstructorPhotoAction } from "../actions";
import {
  addAssignmentAction,
  addQualificationAction,
  removeAssignmentAction,
  removeQualificationAction,
} from "../actions";

export default async function InstructorProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [{ id: rawId }, user] = await Promise.all([params, getSessionUser()]);
  const id = Number(rawId);
  if (!Number.isFinite(id)) notFound();
  const [detail, categories, options] = await Promise.all([
    getInstructorDetail(id),
    listCategories(),
    listCourseOptions(),
  ]);
  if (!detail) notFound();
  const canEdit = Boolean(user && canEditInstructorRecords(user.role));
  const canQualify = Boolean(user && canManageInstructorQualifications(user.role));
  const canAppoint = Boolean(user && canManageInstructorAppointments(user.role));
  const canChangeStatus = Boolean(user && canChangeInstructorStatus(user.role));
  const canManage = Boolean(user && canManageInstructors(user.role));
  const person = detail.profile;
  const today = schoolToday();
  const pastTeaching = detail.assignments.filter((item) => item.endsOn != null && item.endsOn < today);

  return (
    <div className="space-y-6">
      <PageHeader title={personnelHeading(person)} description={`C/NO ${person.computerNumber || "—"} · ${person.appointment || "No appointment"}`}>
        <BackButton fallbackHref="/instructors/registry" />
        {person.photoPath ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={person.photoPath} alt="" className="h-14 w-14 rounded-lg object-cover" />
        ) : null}
        <Badge variant="secondary">{registryStatus(person)}</Badge>
        {canEdit ? <Button asChild><Link href={`/instructors/${id}/edit`}>Edit</Link></Button> : null}
        {canChangeStatus ? <Button asChild variant="outline"><Link href={`/instructors/${id}/status`}>Change status</Link></Button> : null}
        <Button asChild variant="outline"><Link href={`/instructors/${id}/print`}>Print CV</Link></Button>
      </PageHeader>

      <div className="space-y-4">
        {person.photoPath ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={person.photoPath} alt="" className="h-32 w-32 rounded-2xl object-cover shadow-sm" />
        ) : null}
        {canEdit ? (
          <form action={saveInstructorPhotoAction} className="flex flex-wrap items-center gap-2">
            <input type="hidden" name="id" value={person.id} />
            <input name="photo" type="file" accept="image/png,image/jpeg,image/webp" required className="text-sm" />
            <Button type="submit" size="sm">Save photo</Button>
          </form>
        ) : null}
        <PersonnelDetails person={person} />
      </div>

      <Card>
        <CardHeader className="bg-sidebar text-white"><CardTitle>Education</CardTitle></CardHeader>
        <CardContent className="space-y-3 pt-4">
          <p className="text-sm"><span className="text-muted-foreground">Education on the nominal roll: </span>{person.education || "—"}</p>
          {detail.qualifications.length === 0 ? (
            <p className="text-sm text-muted-foreground">No extra qualifications recorded.</p>
          ) : detail.qualifications.map((item) => (
            <div key={item.id} className="flex items-start justify-between gap-3 border-b pb-3">
              <div>
                <p className="font-medium">{item.title}</p>
                <p className="text-sm text-muted-foreground">
                  {[item.institution || "Place not recorded", item.yearCompleted || "Year not recorded", item.qualificationType, item.specialization].filter(Boolean).join(" · ")}
                </p>
              </div>
              {canQualify ? (
                <form action={removeQualificationAction}>
                  <input type="hidden" name="id" value={item.id} />
                  <input type="hidden" name="instructorId" value={id} />
                  <Button type="submit" size="sm" variant="ghost">Remove</Button>
                </form>
              ) : null}
            </div>
          ))}
          {canQualify ? (
            <form action={addQualificationAction.bind(null, id)} className="grid gap-3 sm:grid-cols-2">
              <Labelled name="title" label="Qualification" required />
              <Labelled name="institution" label="Institution" />
              <Labelled name="yearCompleted" label="Year" />
              <Labelled name="qualificationType" label="Type" />
              <Button type="submit">Add qualification</Button>
            </form>
          ) : null}
        </CardContent>
      </Card>

      <ServiceRecordSections
        currentAppointment={person.appointment}
        attendedCourses={detail.attendedCourses}
        appointments={detail.appointments}
        assignments={detail.assignments}
        slots={detail.slots}
        today={today}
      />

      <Card>
        <CardHeader className="bg-sidebar text-white"><CardTitle>Courses taught before</CardTitle></CardHeader>
        <CardContent className="space-y-3 pt-4">
          {pastTeaching.length === 0 ? (
            <p className="text-sm text-muted-foreground">No previous teaching assignment is recorded.</p>
          ) : pastTeaching.map((item) => (
            <div key={item.id} className="flex items-start justify-between gap-3 border-b pb-3 text-sm">
              <div>
                <p className="font-medium">{item.courseCode} — {item.courseName}</p>
                <p className="text-muted-foreground">{item.subjectName || item.duty}{item.intakeNumber ? ` · ${item.intakeNumber}` : ""} · {item.startsOn}{item.endsOn ? ` to ${item.endsOn}` : ""}</p>
              </div>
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
              <Button type="submit">Save teaching record</Button>
            </form>
          ) : null}
        </CardContent>
      </Card>

      {canAppoint ? (
        <Card>
          <CardHeader className="bg-sidebar text-white"><CardTitle>Record appointment</CardTitle></CardHeader>
          <CardContent className="pt-4">
            <form action={addInstructorAppointmentAction.bind(null, id)} className="grid gap-3 sm:grid-cols-2">
              <Labelled name="title" label="Appointment" required />
              <div className="space-y-2">
                <Label htmlFor="categoryId">Category</Label>
                <select id="categoryId" name="categoryId" className="border-input bg-background h-9 w-full rounded-lg border px-2.5 text-sm" defaultValue="">
                  <option value="">No category</option>
                  {categories.filter((category) => category.isActive).map((category) => (
                    <option key={category.id} value={category.id}>{category.name}</option>
                  ))}
                </select>
              </div>
              <Labelled name="effectiveDate" label="Effective date" type="date" required />
              <Labelled name="endDate" label="End date" type="date" />
              <Labelled name="remarks" label="Remarks" />
              <Button type="submit">Save appointment</Button>
            </form>
          </CardContent>
        </Card>
      ) : null}
    </div>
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
