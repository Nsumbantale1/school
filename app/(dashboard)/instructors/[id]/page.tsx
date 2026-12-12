export const dynamic = "force-dynamic";

import Link from "next/link";
import { notFound } from "next/navigation";
import { Pencil } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/page-header";
import { BackButton } from "@/components/back-button";
import { getSessionUser } from "@/lib/auth";
import { canManageInstructors } from "@/lib/auth/guards";
import { decodeInstructorId, fullName, instructorPath } from "@/lib/instructors/roster";
import { getInstructor } from "@/lib/instructors/store";
import { ArchiveInstructorButton } from "../_components/archive-instructor-button";

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function InstructorProfilePage({ params }: PageProps) {
  const { id: rawId } = await params;
  const id = decodeInstructorId(rawId);
  const [user, person] = await Promise.all([
    getSessionUser(),
    getInstructor(id),
  ]);

  if (!person) notFound();

  const canManage = Boolean(user && canManageInstructors(user.role));
  const name = fullName(person);

  return (
    <div className="space-y-6">
      <PageHeader title={name} description={person.rank}>
        <BackButton fallbackHref="/instructors" />
        {canManage ? (
          <>
            <Button asChild>
              <Link href={instructorPath(person.id, "/edit")}>
                <Pencil className="mr-2 h-4 w-4" />
                Edit
              </Link>
            </Button>
            <ArchiveInstructorButton id={person.id} archived={person.archived} />
          </>
        ) : null}
      </PageHeader>

      {person.archived ? (
        <p className="rounded-lg border border-dashed px-3 py-2 text-sm">
          Archived. This record stays in the school database.
        </p>
      ) : null}

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary">{person.rank || "—"}</Badge>
            {person.unit ? <Badge variant="outline">{person.unit}</Badge> : null}
          </div>
          <CardTitle>{person.appointment || "No appointment"}</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="grid gap-4 sm:grid-cols-2">
            <Field label="Education" value={person.education} wide />
            <Field label="Trade" value={person.trade} wide />
            <Field label="Army number" value={person.ano} />
            <Field label="Unit" value={person.unit} />
            <Field label="Marital status" value={person.maritalStatus} />
            <Field label="S/NO" value={person.sno} />
            <Field label="Remarks" value={person.remarks} wide />
          </dl>
        </CardContent>
      </Card>
    </div>
  );
}

function Field({
  label,
  value,
  wide,
}: {
  label: string;
  value: string;
  wide?: boolean;
}) {
  return (
    <div className={wide ? "sm:col-span-2" : undefined}>
      <dt className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
        {label}
      </dt>
      <dd className="mt-1 text-sm break-words whitespace-pre-wrap">{value || "—"}</dd>
    </div>
  );
}
