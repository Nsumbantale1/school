export const dynamic = "force-dynamic";

import Link from "next/link";
import { GraduationCap, Plus, Upload, UserCheck, Users, CalendarCheck, Palmtree } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/page-header";
import { StatCard } from "@/components/stat-card";
import { getSessionUser } from "@/lib/auth";
import { canManageInstructors } from "@/lib/auth/guards";
import {
  countByRank,
  countGroups,
  filterRegistry,
  instructorStats,
  registryStatus,
  type RegistrySort,
} from "@/lib/instructor-management/roster";
import { listUpcomingLessons, loadInstructorRecords } from "@/lib/instructor-management/store";
import { InstructorCharts } from "./_components/instructor-charts";
import { setInstructorActiveAction } from "./actions";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";

const PAGE_SIZE = 10;
const STATUSES = ["Available", "Teaching", "On leave", "Inactive"];

function one(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] ?? "" : value ?? "";
}

function href(params: Record<string, string>, patch: Record<string, string | undefined>) {
  const next = new URLSearchParams();
  for (const [key, value] of Object.entries({ ...params, ...patch })) {
    if (value) next.set(key, value);
  }
  const query = next.toString();
  return query ? `/instructors?${query}` : "/instructors";
}

export default async function InstructorsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const query = {
    q: one(params.q),
    rank: one(params.rank),
    trade: one(params.trade),
    appointment: one(params.appointment),
    status: one(params.status),
    sort: (one(params.sort) || "rank") as RegistrySort,
    dir: one(params.dir) === "desc" ? "desc" as const : "asc" as const,
    page: Number(one(params.page) || "1"),
  };
  const flat = {
    q: query.q,
    rank: query.rank,
    trade: query.trade,
    appointment: query.appointment,
    status: query.status,
    sort: query.sort,
    dir: query.dir,
  };
  const [user, records, upcoming] = await Promise.all([
    getSessionUser(),
    loadInstructorRecords(),
    listUpcomingLessons(),
  ]);
  const canManage = Boolean(user && canManageInstructors(user.role));
  const stats = instructorStats(records);
  const registry = filterRegistry(records, { ...query, pageSize: PAGE_SIZE });
  const ranks = [...new Set(records.map((row) => row.rank))].sort();
  const trades = [...new Set(records.map((row) => row.trade).filter(Boolean))].sort();
  const appointments = [...new Set(records.map((row) => row.appointment).filter(Boolean))].sort();
  const active = records.filter((row) => row.isActive);
  const from = registry.total === 0 ? 0 : (registry.page - 1) * registry.pageSize + 1;
  const to = Math.min(registry.total, registry.page * registry.pageSize);

  return (
    <div className="space-y-6">
      <PageHeader title="Instructor Management" description="Profiles are linked to the school nominal roll. Only Mkufunzi appointments start as instructors.">
        {canManage ? (
          <>
            <Button asChild><Link href="/instructors/new"><Plus className="mr-2 h-4 w-4" />Add instructor</Link></Button>
            <Button asChild variant="outline"><Link href="/instructors/import"><Upload className="mr-2 h-4 w-4" />Import</Link></Button>
          </>
        ) : null}
        <Button asChild variant="outline"><a href="/api/instructors/export?format=xlsx">Excel</a></Button>
        <Button asChild variant="outline"><a href="/api/instructors/export?format=pdf">PDF</a></Button>
      </PageHeader>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard title="Total instructors" value={stats.total} icon={Users} tone="slate" description="Instructor profiles, not the whole roll" />
        <StatCard title="Active" value={stats.active} icon={UserCheck} tone="primary" />
        <StatCard title="Senior" value={stats.senior} icon={GraduationCap} tone="highlight" description="Active Maj and above" />
        <StatCard title="Currently teaching" value={stats.teaching} icon={CalendarCheck} tone="blue" description="Active assignment covering today" />
        <StatCard title="Available" value={stats.available} icon={UserCheck} tone="olive" description="Active, not teaching, not on leave" />
        <StatCard title="On leave" value={stats.onLeave} icon={Palmtree} tone="maroon" />
      </div>

      <InstructorCharts
        rank={countByRank(active.map((row) => ({ rank: row.rank, active: true })))}
        trade={countGroups(active.map((row) => ({ value: row.trade, active: true })))}
        appointment={countGroups(active.map((row) => ({ value: row.appointment, active: true })))}
      />

      <Card>
        <CardHeader className="bg-sidebar text-white">
          <CardTitle>Upcoming teaching</CardTitle>
        </CardHeader>
        <CardContent className="pt-4">
          {upcoming.length === 0 ? (
            <p className="text-sm text-muted-foreground">No lessons are on the timetable from today onward.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Course</TableHead>
                  <TableHead>Subject</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Instructor</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {upcoming.map((lesson) => (
                  <TableRow key={lesson.id}>
                    <TableCell>{lesson.courseCode || "—"}</TableCell>
                    <TableCell>{lesson.subjectName}</TableCell>
                    <TableCell>{lesson.sessionDate}</TableCell>
                    <TableCell>{lesson.instructor}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="bg-sidebar text-white">
          <CardTitle>Instructor registry</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 pt-4">
          <form className="flex flex-wrap items-center gap-2" action="/instructors">
            <input name="q" defaultValue={query.q} placeholder="Search by army number, name, rank, or C/NO" className="border-input bg-background h-9 min-w-64 flex-1 rounded-lg border px-3 text-sm" />
            <Filter name="rank" label="Rank" value={query.rank} options={ranks} />
            <Filter name="trade" label="Trade" value={query.trade} options={trades} />
            <Filter name="appointment" label="Appointment" value={query.appointment} options={appointments} />
            <Filter name="status" label="Status" value={query.status} options={STATUSES} />
            <Button type="submit">Search</Button>
          </form>
          <div className="overflow-x-auto rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <SortHead label="Army No" column="army" query={flat} />
                  <TableHead>C/NO</TableHead>
                  <SortHead label="Rank" column="rank" query={flat} />
                  <SortHead label="Name" column="name" query={flat} />
                  <SortHead label="Appointment" column="appointment" query={flat} />
                  <SortHead label="Trade" column="trade" query={flat} />
                  <TableHead>Qualification</TableHead>
                  <SortHead label="Status" column="status" query={flat} />
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {registry.rows.length === 0 ? (
                  <TableRow><TableCell colSpan={9} className="py-8 text-center text-muted-foreground">No instructor profiles match.</TableCell></TableRow>
                ) : registry.rows.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell>{row.armyNumber}</TableCell>
                    <TableCell>{row.computerNumber || "—"}</TableCell>
                    <TableCell>{row.rank}</TableCell>
                    <TableCell className="whitespace-normal font-medium">{row.name}</TableCell>
                    <TableCell className="whitespace-normal">{row.appointment || "—"}</TableCell>
                    <TableCell>{row.trade || "—"}</TableCell>
                    <TableCell className="whitespace-normal">{row.qualification || "—"}</TableCell>
                    <TableCell><StatusLabel status={registryStatus(row)} /></TableCell>
                    <TableCell>
                      <div className="flex gap-1">
                        <Button asChild size="sm" variant="outline"><Link href={`/instructors/${row.id}`}>View</Link></Button>
                        {canManage ? (
                          <>
                            <Button asChild size="sm" variant="outline"><Link href={`/instructors/${row.id}/edit`}>Edit</Link></Button>
                            <form action={setInstructorActiveAction}>
                              <input type="hidden" name="id" value={row.id} />
                              <input type="hidden" name="active" value={row.isActive ? "0" : "1"} />
                              <Button type="submit" size="sm" variant="ghost">{row.isActive ? "Deactivate" : "Activate"}</Button>
                            </form>
                          </>
                        ) : null}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <div className="flex items-center justify-between text-sm text-muted-foreground">
            <p>Showing {from}–{to} of {registry.total}</p>
            <div className="flex gap-2">
              {registry.page <= 1 ? (
                <Button size="sm" variant="outline" disabled>Previous</Button>
              ) : (
                <Button asChild size="sm" variant="outline"><Link href={href(flat, { page: String(registry.page - 1) })}>Previous</Link></Button>
              )}
              <span className="px-2 py-1">{registry.page} / {registry.pages}</span>
              {registry.page >= registry.pages ? (
                <Button size="sm" variant="outline" disabled>Next</Button>
              ) : (
                <Button asChild size="sm" variant="outline"><Link href={href(flat, { page: String(registry.page + 1) })}>Next</Link></Button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function Filter({ name, label, value, options }: { name: string; label: string; value: string; options: string[] }) {
  return (
    <select name={name} defaultValue={value} aria-label={label} className="border-input bg-background h-9 rounded-lg border px-2 text-sm">
      <option value="">{label}</option>
      {options.map((option) => <option key={option} value={option}>{option}</option>)}
    </select>
  );
}

function SortHead({ label, column, query }: { label: string; column: RegistrySort; query: Record<string, string> }) {
  const dir = query.sort === column && query.dir === "asc" ? "desc" : "asc";
  return (
    <TableHead>
      <Link href={href(query, { sort: column, dir, page: "1" })} className="hover:underline">{label}</Link>
    </TableHead>
  );
}

function StatusLabel({ status }: { status: string }) {
  const variant = status === "Available" || status === "Teaching" ? "success" : status === "Inactive" ? "outline" : "secondary";
  return <Badge variant={variant}>{status}</Badge>;
}
