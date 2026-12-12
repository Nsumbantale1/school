import { notFound } from "next/navigation";
import { PageHeader } from "@/components/page-header";
import { BackButton } from "@/components/back-button";
import { requireRole } from "@/lib/auth/guards";
import {
  decodeInstructorId,
  fullName,
  instructorPath,
  uniqueValues,
} from "@/lib/instructors/roster";
import { getInstructor, listInstructors } from "@/lib/instructors/store";
import { InstructorForm } from "../../_components/instructor-form";

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function EditInstructorPage({ params }: PageProps) {
  await requireRole(["admin"]);
  const { id: rawId } = await params;
  const id = decodeInstructorId(rawId);
  const [person, records] = await Promise.all([
    getInstructor(id),
    listInstructors(),
  ]);

  if (!person) notFound();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Edit instructor"
        description={`${person.rank} ${fullName(person)}`.trim()}
      >
        <BackButton fallbackHref={instructorPath(person.id)} />
      </PageHeader>
      <InstructorForm
        initial={person}
        suggestions={{
          rank: uniqueValues(records, "rank"),
          appointment: uniqueValues(records, "appointment"),
          trade: uniqueValues(records, "trade"),
          education: uniqueValues(records, "education"),
          unit: uniqueValues(records, "unit"),
        }}
      />
    </div>
  );
}
