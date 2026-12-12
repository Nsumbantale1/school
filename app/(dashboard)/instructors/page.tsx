export const dynamic = "force-dynamic";

import Link from "next/link";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/page-header";
import { getSessionUser } from "@/lib/auth";
import { canManageInstructors } from "@/lib/auth/guards";
import { listInstructors } from "@/lib/instructors/store";
import { InstructorsRoster } from "./_components/instructors-roster";

export default async function InstructorsPage() {
  const [user, records] = await Promise.all([
    getSessionUser(),
    listInstructors(),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Instructors"
        description="Nominal roll of instructors and staff. Changes are saved in the school database."
      >
        {user && canManageInstructors(user.role) ? (
          <Button asChild>
            <Link href="/instructors/new">
              <Plus className="mr-2 h-4 w-4" />
              Add instructor
            </Link>
          </Button>
        ) : null}
      </PageHeader>
      <InstructorsRoster records={records} />
    </div>
  );
}
