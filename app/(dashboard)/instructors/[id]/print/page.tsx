export const dynamic = "force-dynamic";

import { notFound } from "next/navigation";
import { PageHeader } from "@/components/page-header";
import { BackButton } from "@/components/back-button";
import { personnelHeading, registryStatus } from "@/lib/instructor-management/roster";
import { getInstructorDetail, schoolToday } from "@/lib/instructor-management/store";
import { PersonnelDetails } from "../../_components/personnel-details";
import { PrintButton } from "../../_components/print-button";

export default async function PrintInstructorPage({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  if (!Number.isFinite(id)) notFound();
  const detail = await getInstructorDetail(id);
  if (!detail) notFound();
  const person = detail.profile;
  const today = schoolToday();
  const currentTeaching = detail.assignments.filter((item) => item.startsOn <= today && (item.endsOn == null || item.endsOn >= today));
  const pastTeaching = detail.assignments.filter((item) => item.endsOn != null && item.endsOn < today);

  return (
    <div className="space-y-6">
      <PageHeader title={personnelHeading(person)} description={`C/NO ${person.computerNumber} · ${registryStatus(person)}`}>
        <BackButton fallbackHref={`/instructors/${id}`} />
        <PrintButton />
      </PageHeader>
      {person.photoPath ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={person.photoPath} alt="" className="h-32 w-32 rounded-lg object-cover" />
      ) : null}
      <section className="space-y-2">
        <h2 className="font-semibold">Personal details</h2>
        <PersonnelDetails person={person} />
      </section>
      <section className="space-y-2">
        <h2 className="font-semibold">Education</h2>
        <p className="text-sm">{person.education || "—"}</p>
        {detail.qualifications.map((item) => (
          <p key={item.id} className="text-sm">{item.title} · {item.institution || "Place not recorded"} · {item.yearCompleted || "Year not recorded"}</p>
        ))}
      </section>
      <section className="space-y-2">
        <h2 className="font-semibold">Courses attended</h2>
        {detail.attendedCourses.length === 0 ? <p className="text-sm text-muted-foreground">None linked.</p> : detail.attendedCourses.map((item) => (
          <p key={item.enrollmentId} className="text-sm">{item.courseCode} — {item.courseName} · {item.place} · {item.year} · Intake {item.intakeNumber}</p>
        ))}
      </section>
      <section className="space-y-2">
        <h2 className="font-semibold">Subjects teaching now</h2>
        {currentTeaching.length === 0 && detail.slots.filter((slot) => slot.sessionDate >= today).length === 0 ? (
          <p className="text-sm text-muted-foreground">None recorded.</p>
        ) : (
          <>
            {currentTeaching.map((item) => (
              <p key={item.id} className="text-sm">{item.subjectName || item.duty} · {item.courseCode} — {item.courseName}</p>
            ))}
            {detail.slots.filter((slot) => slot.sessionDate >= today).map((slot) => (
              <p key={slot.id} className="text-sm">{slot.subjectName} · {slot.courseCode || "No course"} · {slot.sessionDate}</p>
            ))}
          </>
        )}
      </section>
      <section className="space-y-2">
        <h2 className="font-semibold">Courses taught before</h2>
        {pastTeaching.length === 0 ? <p className="text-sm text-muted-foreground">None recorded.</p> : pastTeaching.map((item) => (
          <p key={item.id} className="text-sm">{item.courseCode} — {item.courseName} · {item.subjectName || item.duty} · {item.startsOn}{item.endsOn ? ` to ${item.endsOn}` : ""}</p>
        ))}
      </section>
      <section className="space-y-2">
        <h2 className="font-semibold">Appointments held</h2>
        <p className="text-sm">Current: {person.appointment || "—"}</p>
        {detail.appointments.map((item) => (
          <p key={item.id} className="text-sm">{item.title} · {item.effectiveDate}{item.endDate ? ` to ${item.endDate}` : " to present"}</p>
        ))}
      </section>
    </div>
  );
}
