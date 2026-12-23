export const dynamic = "force-dynamic";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { fullName } from "@/lib/instructor-management/roster";
import { listAllQualifications } from "@/lib/instructor-management/store";

export default async function InstructorQualificationsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] ?? "" : value ?? "");
  const q = one(params.q).toLowerCase();
  const verification = one(params.verification);
  const rows = (await listAllQualifications()).filter((row) => {
    if (verification && row.verificationStatus !== verification) return false;
    if (!q) return true;
    return [row.title, row.institution, row.qualificationType, row.specialization, row.armyNumber, row.surname, row.firstName]
      .join(" ")
      .toLowerCase()
      .includes(q);
  });
  return (
    <div className="space-y-6">
      <PageHeader title="Qualifications" description="Qualifications recorded against instructor profiles. No document vault is kept here." />
      <form className="flex flex-wrap gap-2">
        <input name="q" defaultValue={q} placeholder="Search qualification, institution, or instructor" className="border-input bg-background h-9 min-w-64 flex-1 rounded-lg border px-3 text-sm" />
        <select name="verification" defaultValue={verification} className="border-input bg-background h-9 rounded-lg border px-2 text-sm">
          <option value="">Verification</option>
          <option value="pending">Pending</option>
          <option value="verified">Verified</option>
          <option value="rejected">Rejected</option>
        </select>
        <Button type="submit">Search</Button>
      </form>
      <Card>
        <CardContent className="pt-4">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Army No</TableHead>
                <TableHead>Instructor</TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Institution</TableHead>
                <TableHead>Year</TableHead>
                <TableHead>Specialization</TableHead>
                <TableHead>Verification</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.length === 0 ? (
                <TableRow><TableCell colSpan={8} className="py-8 text-center text-muted-foreground">No qualifications match.</TableCell></TableRow>
              ) : rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>{row.armyNumber}</TableCell>
                  <TableCell>
                    <Link href={`/instructors/${row.instructorId}?tab=qualifications`} className="font-medium hover:underline">
                      {row.rank} {fullName(row)}
                    </Link>
                  </TableCell>
                  <TableCell className="whitespace-normal">{row.title}</TableCell>
                  <TableCell>{row.qualificationType || "—"}</TableCell>
                  <TableCell>{row.institution || "—"}</TableCell>
                  <TableCell>{row.yearCompleted || "—"}</TableCell>
                  <TableCell>{row.specialization || "—"}</TableCell>
                  <TableCell>{row.verificationStatus}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
