import { notFound } from "next/navigation";
import { PageHeader } from "@/components/page-header";
import { BackButton } from "@/components/back-button";
import { requireRole } from "@/lib/auth/guards";
import {
  getInstructorDetail,
  instructorCategoryId,
  listCategories,
  listInstructorSpecializations,
  listSpecializations,
} from "@/lib/instructor-management/store";
import { InstructorForm } from "../../_components/instructor-form";

export default async function EditInstructorPage({ params }: { params: Promise<{ id: string }> }) {
  await requireRole(["admin", "chief_instructor"]);
  const id = Number((await params).id);
  if (!Number.isFinite(id)) notFound();
  const detail = await getInstructorDetail(id);
  if (!detail) notFound();
  const [categories, specializations, selected, categoryId] = await Promise.all([
    listCategories(),
    listSpecializations(),
    listInstructorSpecializations(id),
    instructorCategoryId(id),
  ]);
  const person = detail.profile;
  return (
    <div className="space-y-6">
      <PageHeader title="Edit instructor" description={`${person.rank} ${person.name}`}>
        <BackButton fallbackHref={`/instructors/${id}`} />
      </PageHeader>
      <InstructorForm
        mode="edit"
        instructorId={id}
        personnel={[]}
        categories={categories.filter((category) => category.isActive || category.id === categoryId)}
        specializations={specializations}
        selectedSpecializationIds={selected.map((item) => item.id)}
        initial={{
          sno: person.sno,
          ano: person.armyNumber,
          rank: person.rank,
          firstName: person.firstName,
          middleName: person.middleName,
          surname: person.surname,
          appointment: person.appointment,
          computerNumber: person.computerNumber,
          trade: person.trade,
          education: person.education,
          maritalStatus: person.maritalStatus,
          unit: person.unit,
          remarks: person.remarks,
          categoryId,
          designation: detail.designation,
          dateAppointed: detail.dateAppointed,
          instructorRemarks: detail.instructorRemarks,
        }}
      />
    </div>
  );
}
