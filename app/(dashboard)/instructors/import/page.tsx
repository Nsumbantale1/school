import { PageHeader } from "@/components/page-header";
import { BackButton } from "@/components/back-button";
import { requireRole } from "@/lib/auth/guards";
import { ImportForm } from "../_components/import-form";

export default async function ImportInstructorsPage() {
  await requireRole(["admin"]);
  return (
    <div className="space-y-6">
      <PageHeader title="Import nominal roll" description="Preview the workbook first. Duplicate army numbers stay as they are. Rows without a C/NO are skipped. Only Mkufunzi appointments become instructor profiles.">
        <BackButton fallbackHref="/instructors" />
      </PageHeader>
      <ImportForm />
    </div>
  );
}
