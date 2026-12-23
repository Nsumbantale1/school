export const dynamic = "force-dynamic";

import { notFound, redirect } from "next/navigation";
import { PageHeader } from "@/components/page-header";
import { BackButton } from "@/components/back-button";
import { getSessionUser } from "@/lib/auth";
import { canRegisterInstructors } from "@/lib/auth/guards";
import { personnelHeading } from "@/lib/instructor-management/roster";
import { getPersonnelServiceRecord, schoolToday } from "@/lib/instructor-management/store";
import { PersonnelDetails } from "../../_components/personnel-details";
import { PromoteInstructorButton } from "../../_components/promote-instructor-button";
import { ServiceRecordSections } from "../../_components/service-record-sections";

export default async function OtherPersonnelPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [{ id: rawId }, user] = await Promise.all([params, getSessionUser()]);
  const id = Number(rawId);
  if (!Number.isFinite(id)) notFound();
  const record = await getPersonnelServiceRecord(id);
  if (!record) notFound();
  const { person } = record;
  if (person.instructorId) redirect(`/instructors/${person.instructorId}`);
  const canPromote = Boolean(user && canRegisterInstructors(user.role));

  return (
    <div className="space-y-6">
      <PageHeader
        title={personnelHeading(person)}
        description="Courses attended, appointments held, and teaching duties for this member of the school."
      >
        <BackButton fallbackHref="/instructors/others" />
        {canPromote ? <PromoteInstructorButton personnelId={person.id} /> : null}
      </PageHeader>
      <PersonnelDetails person={person} />
      <ServiceRecordSections
        currentAppointment={person.appointment}
        attendedCourses={record.attendedCourses}
        appointments={record.appointments}
        assignments={record.assignments}
        slots={record.slots}
        today={schoolToday()}
      />
    </div>
  );
}
