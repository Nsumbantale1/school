export const dynamic = "force-dynamic";

import Link from "next/link";
import { redirect } from "next/navigation";
import { Plus, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/page-header";
import { getSessionUser } from "@/lib/auth";
import { canRegisterInstructors } from "@/lib/auth/guards";
import { filterRegistry } from "@/lib/instructor-management/roster";
import { loadInstructorRecords } from "@/lib/instructor-management/store";
import { RegistryPanel, readRegistryQuery } from "../_components/registry-panel";

export default async function InstructorRegistryPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [params, user, records] = await Promise.all([searchParams, getSessionUser(), loadInstructorRecords()]);
  const query = readRegistryQuery(params);
  if (query.q && !query.rank && !query.trade && !query.appointment && !query.specialization && !query.status) {
    const match = filterRegistry(records, { q: query.q, page: 1, pageSize: 2 });
    if (match.total === 1) redirect(`/instructors/${match.rows[0].id}`);
  }
  const canManage = Boolean(user && canRegisterInstructors(user.role));
  return (
    <div className="space-y-6">
      <PageHeader title="Instructor names" description="Open a name to see the instructor CV. Download the full instructor list below.">
        {canManage ? (
          <>
            <Button asChild><Link href="/instructors/new"><Plus className="mr-2 h-4 w-4" />Add instructor</Link></Button>
            <Button asChild variant="outline"><Link href="/instructors/import"><Upload className="mr-2 h-4 w-4" />Import</Link></Button>
          </>
        ) : null}
        <Button asChild variant="outline"><a href="/api/instructors/export?format=xlsx">Download Excel</a></Button>
        <Button asChild variant="outline"><a href="/api/instructors/export?format=pdf">Download PDF</a></Button>
      </PageHeader>
      <RegistryPanel records={records} query={query} basePath="/instructors/registry" />
    </div>
  );
}
