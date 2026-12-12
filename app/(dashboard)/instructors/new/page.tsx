import { PageHeader } from "@/components/page-header";
import { BackButton } from "@/components/back-button";
import { requireRole } from "@/lib/auth/guards";
import { listPersonnelChoices, nextPersonnelSno } from "@/lib/instructor-management/store";
import { InstructorForm } from "../_components/instructor-form";

export default async function NewInstructorPage() {
  await requireRole(["admin"]);
  const [personnel, sno] = await Promise.all([listPersonnelChoices(), nextPersonnelSno()]);
  return (
    <div className="space-y-6">
      <PageHeader title="Add instructor" description="Link a nominal-roll record, or add a person with a C/NO.">
        <BackButton fallbackHref="/instructors" />
      </PageHeader>
      <InstructorForm mode="create" personnel={personnel} initial={{ sno, ano: "", rank: "", firstName: "", middleName: "", surname: "", appointment: "", computerNumber: "", trade: "", education: "", maritalStatus: "", unit: "SOFA", remarks: "" }} />
    </div>
  );
}
