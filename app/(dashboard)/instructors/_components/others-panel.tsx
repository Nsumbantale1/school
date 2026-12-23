import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { filterPersonnel, type PersonnelRow } from "@/lib/instructor-management/roster";
import { PromoteInstructorButton } from "./promote-instructor-button";

const PAGE_SIZE = 10;

export function OthersPanel({
  records,
  query,
  canPromote,
}: {
  records: PersonnelRow[];
  query: { q: string; rank: string; trade: string; appointment: string; page: number };
  canPromote: boolean;
}) {
  const registry = filterPersonnel(records, { ...query, pageSize: PAGE_SIZE });
  const ranks = [...new Set(records.map((row) => row.rank))].sort();
  const trades = [...new Set(records.map((row) => row.trade).filter(Boolean))].sort();
  const appointments = [...new Set(records.map((row) => row.appointment).filter(Boolean))].sort();
  const from = registry.total === 0 ? 0 : (registry.page - 1) * registry.pageSize + 1;
  const to = Math.min(registry.total, registry.page * registry.pageSize);

  function href(patch: Record<string, string | undefined>) {
    const next = new URLSearchParams();
    for (const [key, value] of Object.entries({
      q: query.q,
      rank: query.rank,
      trade: query.trade,
      appointment: query.appointment,
      page: String(query.page),
      ...patch,
    })) {
      if (value) next.set(key, value);
    }
    const text = next.toString();
    return text ? `/instructors/others?${text}` : "/instructors/others";
  }

  return (
    <Card>
      <CardHeader className="bg-sidebar text-white">
        <CardTitle>Others</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4 pt-4">
        <form className="flex flex-wrap items-center gap-2" action="/instructors/others">
          <input name="q" defaultValue={query.q} placeholder="Search army number, name, rank, trade, or appointment" className="border-input bg-background h-9 min-w-64 flex-1 rounded-lg border px-3 text-sm" />
          <Filter name="rank" label="Rank" value={query.rank} options={ranks} />
          <Filter name="trade" label="Trade" value={query.trade} options={trades} />
          <Filter name="appointment" label="Appointment" value={query.appointment} options={appointments} />
          <Button type="submit">Search</Button>
        </form>
        <div className="overflow-x-auto rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Army No</TableHead>
                <TableHead>Rank</TableHead>
                <TableHead>Name</TableHead>
                <TableHead>C/NO</TableHead>
                <TableHead>Trade</TableHead>
                <TableHead>Appointment</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {registry.rows.length === 0 ? (
                <TableRow><TableCell colSpan={7} className="py-8 text-center text-muted-foreground">No other personnel match.</TableCell></TableRow>
              ) : registry.rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>
                    <Link href={`/instructors/others/${row.id}`} className="hover:underline">{row.armyNumber}</Link>
                  </TableCell>
                  <TableCell>{row.rank}</TableCell>
                  <TableCell className="whitespace-normal font-medium">
                    <Link href={`/instructors/others/${row.id}`} className="hover:underline">{row.name}</Link>
                  </TableCell>
                  <TableCell>{row.computerNumber || "—"}</TableCell>
                  <TableCell>{row.trade || "—"}</TableCell>
                  <TableCell className="whitespace-normal">{row.appointment || "—"}</TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1">
                      <Button asChild size="sm" variant="outline"><Link href={`/instructors/others/${row.id}`}>Open details</Link></Button>
                      {canPromote ? <PromoteInstructorButton personnelId={row.id} /> : null}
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

export function readOthersQuery(params: Record<string, string | string[] | undefined>) {
  const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] ?? "" : value ?? "");
  return {
    q: one(params.q),
    rank: one(params.rank),
    trade: one(params.trade),
    appointment: one(params.appointment),
    page: Number(one(params.page) || "1"),
  };
}
