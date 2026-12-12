import { PageHeader } from "@/components/page-header";
import { BackButton } from "@/components/back-button";
import { requireRole } from "@/lib/auth/guards";
import { blankInstructor, nextSno, uniqueValues } from "@/lib/instructors/roster";
import { listInstructors } from "@/lib/instructors/store";
import { InstructorForm } from "../_components/instructor-form";

export default async function NewInstructorPage() {
  await requireRole(["admin"]);
  const records = await listInstructors();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Add instructor"
        description="Add a person to the nominal roll"
      >
        <BackButton fallbackHref="/instructors" />
      </PageHeader>
      <InstructorForm
        initial={blankInstructor(nextSno(records))}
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
