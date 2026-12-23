import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  filterRegistry,
  registryStatus,
  STATUS_LABEL,
  INSTRUCTOR_STATUSES,
  type RegistryRow,
  type RegistrySort,
} from "@/lib/instructor-management/roster";

const PAGE_SIZE = 25;

export function RegistryPanel({
  records,
  query,
  basePath,
  lockedStatus,
}: {
  records: RegistryRow[];
  query: {
    q: string;
    rank: string;
    trade: string;
    appointment: string;
    specialization: string;
    status: string;
    sort: RegistrySort;
    dir: "asc" | "desc";
    page: number;
  };
  basePath: string;
  lockedStatus?: string;
}) {
  const status = lockedStatus ?? query.status;
  const registry = filterRegistry(records, { ...query, status, pageSize: PAGE_SIZE });
  const ranks = [...new Set(records.map((row) => row.rank))].sort();
  const trades = [...new Set(records.map((row) => row.trade).filter(Boolean))].sort();
  const appointments = [...new Set(records.map((row) => row.appointment).filter(Boolean))].sort();
  const specializations = [...new Set(records.flatMap((row) => row.specializations.split(", ").filter(Boolean)))].sort();
  const flat = {
    q: query.q,
    rank: query.rank,
    trade: query.trade,
    appointment: query.appointment,
    specialization: query.specialization,
    status: lockedStatus ? "" : query.status,
    sort: query.sort,
    dir: query.dir,
  };
  const from = registry.total === 0 ? 0 : (registry.page - 1) * registry.pageSize + 1;
  const to = Math.min(registry.total, registry.page * registry.pageSize);

  function href(patch: Record<string, string | undefined>) {
    const next = new URLSearchParams();
    for (const [key, value] of Object.entries({ ...flat, ...patch })) {
      if (value) next.set(key, value);
    }
    const text = next.toString();
    return text ? `${basePath}?${text}` : basePath;
  }

  return (
    <Card>
      <CardHeader className="bg-sidebar text-white">
        <CardTitle>Instructor registry</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4 pt-4">
        <form className="flex flex-wrap items-center gap-2" action={basePath}>
          <input name="q" defaultValue={query.q} placeholder="Search army number, name, rank, trade, or appointment" className="border-input bg-background h-9 min-w-64 flex-1 rounded-lg border px-3 text-sm" />
          <Filter name="rank" label="Rank" value={query.rank} options={ranks} />
          <Filter name="trade" label="Trade" value={query.trade} options={trades} />
          <Filter name="specialization" label="Specialization" value={query.specialization} options={specializations} />
          <Filter name="appointment" label="Appointment" value={query.appointment} options={appointments} />
          {lockedStatus ? null : (
            <Filter name="status" label="Status" value={query.status} options={INSTRUCTOR_STATUSES.map((item) => STATUS_LABEL[item])} />
          )}
          <Button type="submit">Search</Button>
        </form>
        <div className="overflow-x-auto rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <SortHead label="Army No" column="army" query={flat} href={href} />
                <SortHead label="Rank" column="rank" query={flat} href={href} />
                <SortHead label="Name" column="name" query={flat} href={href} />
                <TableHead>C/NO</TableHead>
                <SortHead label="Trade" column="trade" query={flat} href={href} />
                <SortHead label="Appointment" column="appointment" query={flat} href={href} />
                <TableHead>Specialization</TableHead>
                <SortHead label="Status" column="status" query={flat} href={href} />
              </TableRow>
            </TableHeader>
            <TableBody>
              {registry.rows.length === 0 ? (
                <TableRow><TableCell colSpan={8} className="py-8 text-center text-muted-foreground">No instructor profiles match.</TableCell></TableRow>
              ) : registry.rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>
                    <Link href={`/instructors/${row.id}`} className="hover:underline">{row.armyNumber}</Link>
                  </TableCell>
                  <TableCell>{row.rank}</TableCell>
                  <TableCell className="whitespace-normal font-medium">
                    <Link href={`/instructors/${row.id}`} className="hover:underline">{row.name}</Link>
                  </TableCell>
                  <TableCell>{row.computerNumber || "—"}</TableCell>
                  <TableCell>{row.trade || "—"}</TableCell>
                  <TableCell className="whitespace-normal">{row.appointment || "—"}</TableCell>
                  <TableCell className="whitespace-normal">{row.specializations || "—"}</TableCell>
                  <TableCell><Badge variant={row.status === "active" ? "success" : "secondary"}>{registryStatus(row)}</Badge></TableCell>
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
              <Button asChild size="sm" variant="outline"><Link href={href({ page: String(registry.page - 1) })}>Previous</Link></Button>
            )}
            <span className="px-2 py-1">{registry.page} / {registry.pages}</span>
            {registry.page >= registry.pages ? (
              <Button size="sm" variant="outline" disabled>Next</Button>
            ) : (
              <Button asChild size="sm" variant="outline"><Link href={href({ page: String(registry.page + 1) })}>Next</Link></Button>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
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

function SortHead({
  label,
  column,
  query,
  href,
}: {
  label: string;
  column: RegistrySort;
  query: Record<string, string>;
  href: (patch: Record<string, string | undefined>) => string;
}) {
  const dir = query.sort === column && query.dir === "asc" ? "desc" : "asc";
  return (
    <TableHead>
      <Link href={href({ sort: column, dir, page: "1" })} className="hover:underline">{label}</Link>
    </TableHead>
  );
}

export function readRegistryQuery(params: Record<string, string | string[] | undefined>) {
  const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] ?? "" : value ?? "");
  return {
    q: one(params.q),
    rank: one(params.rank),
    trade: one(params.trade),
    appointment: one(params.appointment),
    specialization: one(params.specialization),
    status: one(params.status),
    sort: (one(params.sort) || "rank") as RegistrySort,
    dir: one(params.dir) === "desc" ? "desc" as const : "asc" as const,
    page: Number(one(params.page) || "1"),
  };
}
