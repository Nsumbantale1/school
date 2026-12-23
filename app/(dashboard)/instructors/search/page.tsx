export const dynamic = "force-dynamic";

import Link from "next/link";
import { redirect } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/page-header";
import { searchSchoolPeople } from "@/lib/instructor-management/store";

export default async function InstructorSearchPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const raw = params.q;
  const q = (Array.isArray(raw) ? raw[0] : raw ?? "").trim();
  const results = await searchSchoolPeople(q);
  if (q && results.instructorTotal + results.otherTotal === 1) {
    const instructor = results.instructors[0];
    const other = results.others[0];
    if (instructor) redirect(`/instructors/${instructor.id}`);
    if (other) redirect(`/instructors/others/${other.id}`);
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Search personnel" description="Find anyone on the school nominal roll, whether they are an instructor or still in Others.">
        <form action="/instructors/search" className="flex w-full max-w-xl gap-2 sm:w-auto">
          <input name="q" defaultValue={q} placeholder="Search army number, name, rank, trade, or appointment" className="border-input bg-background h-9 min-w-64 flex-1 rounded-lg border px-3 text-sm" />
          <Button type="submit">Search</Button>
        </form>
      </PageHeader>

      {!q ? (
        <p className="text-sm text-muted-foreground">Type a name or army number to search instructors and others.</p>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          <ResultCard
            title={`Instructors (${results.instructorTotal})`}
            empty="No instructor matches."
            moreHref={`/instructors/registry?q=${encodeURIComponent(q)}`}
            moreLabel="Open instructor registry"
            rows={results.instructors.map((row) => ({
              key: `instructor-${row.id}`,
              href: `/instructors/${row.id}`,
              title: `${row.rank} ${row.name}`,
              subtitle: `${row.armyNumber} · ${row.appointment || "No appointment"}`,
            }))}
          />
          <ResultCard
            title={`Others (${results.otherTotal})`}
            empty="No other personnel match."
            moreHref={`/instructors/others?q=${encodeURIComponent(q)}`}
            moreLabel="Open Others"
            rows={results.others.map((row) => ({
              key: `other-${row.id}`,
              href: `/instructors/others/${row.id}`,
              title: `${row.rank} ${row.name}`,
              subtitle: `${row.armyNumber} · ${row.appointment || "No appointment"}`,
            }))}
          />
        </div>
      )}
    </div>
  );
}

function ResultCard({
  title,
  empty,
  moreHref,
  moreLabel,
  rows,
}: {
  title: string;
  empty: string;
  moreHref: string;
  moreLabel: string;
  rows: { key: string; href: string; title: string; subtitle: string }[];
}) {
  return (
    <Card>
      <CardHeader className="bg-sidebar text-white">
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 pt-4">
        {rows.length === 0 ? <p className="text-sm text-muted-foreground">{empty}</p> : rows.map((row) => (
          <Link key={row.key} href={row.href} className="block rounded-lg border px-3 py-2 hover:bg-muted">
            <p className="text-sm font-medium">{row.title}</p>
            <p className="text-xs text-muted-foreground">{row.subtitle}</p>
          </Link>
        ))}
        <Button asChild variant="outline" size="sm"><Link href={moreHref}>{moreLabel}</Link></Button>
      </CardContent>
    </Card>
  );
}
