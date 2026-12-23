export const dynamic = "force-dynamic";

import Link from "next/link";
import { GraduationCap, Plus, Upload, UserCheck, Users, UserMinus, Archive, Award, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/page-header";
import { StatCard } from "@/components/stat-card";
import { getSessionUser } from "@/lib/auth";
import { canRegisterInstructors } from "@/lib/auth/guards";
import { countByRank, countGroups, STATUS_LABEL } from "@/lib/instructor-management/roster";
import { instructorDashboardLists, instructorStatusCounts, loadInstructorRecords } from "@/lib/instructor-management/store";
import { InstructorCharts } from "./_components/instructor-charts";

export default async function InstructorDashboardPage() {
  const [user, counts, records, lists] = await Promise.all([
    getSessionUser(),
    instructorStatusCounts(),
    loadInstructorRecords(),
    instructorDashboardLists(),
  ]);
  const canRegister = Boolean(user && canRegisterInstructors(user.role));
  const specializationCounts = countGroups(
    records.flatMap((row) =>
      (row.specializations ? row.specializations.split(", ") : ["—"]).map((value) => ({ value, active: true })),
    ),
  );
  const statusCounts = countGroups(records.map((row) => ({ value: STATUS_LABEL[row.status], active: true })));

  return (
    <div className="space-y-6">
      <PageHeader title="Instructor Dashboard" description="Instructors and other school personnel from the nominal roll. Search finds both groups.">
        {canRegister ? (
          <>
            <Button asChild><Link href="/instructors/new"><Plus className="mr-2 h-4 w-4" />Register</Link></Button>
            <Button asChild variant="outline"><Link href="/instructors/import"><Upload className="mr-2 h-4 w-4" />Import</Link></Button>
          </>
        ) : null}
        <Button asChild variant="outline"><Link href="/instructors/registry">Instructor names</Link></Button>
        <Button asChild variant="outline"><Link href="/instructors/others">Others</Link></Button>
        <Button asChild variant="outline"><a href="/api/instructors/export?format=xlsx">Download names</a></Button>
        <Button asChild variant="outline"><Link href="/instructors/reports">Export reports</Link></Button>
      </PageHeader>

      <form action="/instructors/search" className="flex max-w-xl gap-2">
        <input name="q" placeholder="Search army number, name, rank, trade, or appointment" className="border-input bg-background h-9 flex-1 rounded-lg border px-3 text-sm" />
        <Button type="submit">Search</Button>
      </form>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard title="Instructors" value={counts.total} icon={Users} tone="slate" />
        <StatCard title="Others" value={counts.others} icon={UserRound} tone="blue" />
        <StatCard title="Active" value={counts.active} icon={UserCheck} tone="primary" />
        <StatCard title="Temporarily unavailable" value={counts.temporarilyUnavailable} icon={UserMinus} tone="maroon" />
        <StatCard title="Transferred" value={counts.transferred} icon={GraduationCap} tone="blue" />
        <StatCard title="Retired" value={counts.retired} icon={Archive} tone="olive" />
        <StatCard title="Qualified" value={counts.qualified} icon={Award} tone="highlight" description="Instructors with at least one qualification" />
      </div>

      <InstructorCharts
        rank={countByRank(records.map((row) => ({ rank: row.rank, active: true })))}
        trade={countGroups(records.map((row) => ({ value: row.trade, active: true })))}
        appointment={countGroups(records.map((row) => ({ value: row.appointment, active: true })))}
        specialization={specializationCounts}
        status={statusCounts}
      />

      <div className="grid gap-4 lg:grid-cols-2">
        <Recent title="Recently added" rows={lists.added} />
        <Recent title="Recently updated" rows={lists.updated} />
        <Recent title="Recently transferred" rows={lists.transferred} />
        <Recent title="Recently retired" rows={lists.retired} />
      </div>
    </div>
  );
}

function Recent({
  title,
  rows,
}: {
  title: string;
  rows: { id: number; armyNumber: string; rank: string; firstName: string; surname: string }[];
}) {
  return (
    <Card>
      <CardHeader className="bg-sidebar text-white"><CardTitle>{title}</CardTitle></CardHeader>
      <CardContent className="space-y-2 pt-4">
        {rows.length === 0 ? <p className="text-sm text-muted-foreground">None yet.</p> : rows.map((row) => (
          <Link key={row.id} href={`/instructors/${row.id}`} className="block text-sm hover:underline">
            {row.rank} {row.firstName} {row.surname} · {row.armyNumber}
          </Link>
        ))}
      </CardContent>
    </Card>
  );
}
