export const dynamic = "force-dynamic";

import { redirect } from "next/navigation";
import { PageHeader } from "@/components/page-header";
import { getSessionUser } from "@/lib/auth";
import { canRegisterInstructors } from "@/lib/auth/guards";
import { filterPersonnel } from "@/lib/instructor-management/roster";
import { loadOtherPersonnel } from "@/lib/instructor-management/store";
import { OthersPanel, readOthersQuery } from "../_components/others-panel";

export default async function OthersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [params, user, records] = await Promise.all([searchParams, getSessionUser(), loadOtherPersonnel()]);
  const query = readOthersQuery(params);
  if (query.q && !query.rank && !query.trade && !query.appointment) {
    const match = filterPersonnel(records, { q: query.q, page: 1, pageSize: 2 });
    if (match.total === 1) redirect(`/instructors/others/${match.rows[0].id}`);
  }
  const canPromote = Boolean(user && canRegisterInstructors(user.role));
  return (
    <div className="space-y-6">
      <PageHeader
        title="Others"
        description="School personnel who are not instructors yet. When the army appoints someone, add them to instructors from this list."
      />
      <OthersPanel records={records} query={query} canPromote={canPromote} />
    </div>
  );
}
