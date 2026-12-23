import { PageHeader } from "@/components/page-header";
import { STATUS_LABEL, type InstructorStatus } from "@/lib/instructor-management/roster";
import { loadInstructorRecords } from "@/lib/instructor-management/store";
import { RegistryPanel, readRegistryQuery } from "./registry-panel";

export async function InstructorStatusPage({
  status,
  basePath,
  searchParams,
}: {
  status: InstructorStatus;
  basePath: string;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [params, records] = await Promise.all([searchParams, loadInstructorRecords()]);
  const label = STATUS_LABEL[status];
  return (
    <div className="space-y-6">
      <PageHeader title={label} description={`Instructors whose status is ${label}. Open a name to see the instructor CV.`} />
      <RegistryPanel
        records={records}
        query={readRegistryQuery(params)}
        basePath={basePath}
        lockedStatus={label}
      />
    </div>
  );
}
