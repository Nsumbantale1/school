import { PageHeader } from "@/components/page-header";
import { BackButton } from "@/components/back-button";
import { requireRole } from "@/lib/auth/guards";
import { listCategories, listPersonnelChoices, listSpecializations, nextPersonnelSno } from "@/lib/instructor-management/store";
import { InstructorForm } from "../_components/instructor-form";

export default async function NewInstructorPage() {
  await requireRole(["admin"]);
  const [personnel, sno, categories, specializations] = await Promise.all([
    listPersonnelChoices(),
    nextPersonnelSno(),
    listCategories(),
    listSpecializations(),
  ]);
  return (
    <div className="space-y-6">
      <PageHeader title="Add instructor" description="Link a nominal-roll record, or add a person with a C/NO. Existing personnel rows are not overwritten.">
        <BackButton fallbackHref="/instructors/registry" />
      </PageHeader>
      <InstructorForm
        mode="create"
        personnel={personnel}
        categories={categories.filter((category) => category.isActive)}
        specializations={specializations}
        initial={{ sno, ano: "", rank: "", firstName: "", middleName: "", surname: "", appointment: "", computerNumber: "", trade: "", education: "", maritalStatus: "", unit: "SOFA", remarks: "" }}
      />
    </div>
  );
}
