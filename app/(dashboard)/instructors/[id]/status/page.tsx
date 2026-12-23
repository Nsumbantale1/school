export const dynamic = "force-dynamic";

import { notFound } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { PageHeader } from "@/components/page-header";
import { BackButton } from "@/components/back-button";
import { requireRole } from "@/lib/auth/guards";
import { INSTRUCTOR_STATUSES, STATUS_LABEL } from "@/lib/instructor-management/roster";
import { getInstructorDetail } from "@/lib/instructor-management/store";
import { setInstructorStatusAction } from "../../actions";

export default async function ChangeInstructorStatusPage({ params }: { params: Promise<{ id: string }> }) {
  await requireRole(["admin"]);
  const id = Number((await params).id);
  if (!Number.isFinite(id)) notFound();
  const detail = await getInstructorDetail(id);
  if (!detail) notFound();
  const person = detail.profile;
  return (
    <div className="space-y-6">
      <PageHeader title="Change status" description={`${person.rank} ${person.name} · ${person.armyNumber}`}>
        <BackButton fallbackHref={`/instructors/${id}`} />
      </PageHeader>
      <form action={setInstructorStatusAction} className="max-w-xl space-y-4">
        <input type="hidden" name="id" value={id} />
        <p className="text-sm">Current status: {STATUS_LABEL[person.status]}</p>
        <div className="space-y-2">
          <Label htmlFor="status">New status</Label>
          <select id="status" name="status" required className="border-input bg-background h-9 w-full rounded-lg border px-2.5 text-sm" defaultValue="">
            <option value="" disabled>Choose status</option>
            {INSTRUCTOR_STATUSES.filter((status) => status !== person.status).map((status) => (
              <option key={status} value={status}>{STATUS_LABEL[status]}</option>
            ))}
          </select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="effectiveDate">Effective date</Label>
          <Input id="effectiveDate" name="effectiveDate" type="date" required />
        </div>
        <div className="space-y-2">
          <Label htmlFor="reason">Reason</Label>
          <Input id="reason" name="reason" required />
        </div>
        <div className="space-y-2">
          <Label htmlFor="destinationUnit">Destination unit</Label>
          <Input id="destinationUnit" name="destinationUnit" placeholder="Required when the new status is transferred" />
        </div>
        <div className="space-y-2">
          <Label htmlFor="remarks">Remarks</Label>
          <Textarea id="remarks" name="remarks" />
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="confirmed" value="1" required />
          I confirm this status change. The instructor record will be kept.
        </label>
        <Button type="submit">Save status</Button>
      </form>
    </div>
  );
}
