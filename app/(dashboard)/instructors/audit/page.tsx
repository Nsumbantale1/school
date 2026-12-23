export const dynamic = "force-dynamic";

import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/page-header";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { requireRole } from "@/lib/auth/guards";
import { listInstructorAudit } from "@/lib/instructor-management/store";

export default async function InstructorAuditPage() {
  await requireRole(["admin"]);
  const rows = await listInstructorAudit();
  return (
    <div className="space-y-6">
      <PageHeader title="Instructor Audit Trail" description="Instructor changes recorded by the existing signed-in account." />
      <Card>
        <CardContent className="pt-4">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>When</TableHead>
                <TableHead>User</TableHead>
                <TableHead>Action</TableHead>
                <TableHead>Instructor</TableHead>
                <TableHead>Previous</TableHead>
                <TableHead>New</TableHead>
                <TableHead>Detail</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.length === 0 ? (
                <TableRow><TableCell colSpan={7} className="py-8 text-center text-muted-foreground">No instructor audit events yet.</TableCell></TableRow>
              ) : rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell className="whitespace-nowrap">{row.createdAt.toLocaleString("en-GB", { timeZone: "Africa/Dar_es_Salaam" })}</TableCell>
                  <TableCell>{row.userName || "—"}</TableCell>
                  <TableCell>{row.action}</TableCell>
                  <TableCell>
                    {row.instructorId ? (
                      <Link href={`/instructors/${row.instructorId}`} className="hover:underline">
                        {[row.rank, row.firstName, row.surname].filter(Boolean).join(" ") || row.armyNumber}
                      </Link>
                    ) : "—"}
                  </TableCell>
                  <TableCell className="whitespace-normal">{row.previousValue || "—"}</TableCell>
                  <TableCell className="whitespace-normal">{row.newValue || "—"}</TableCell>
                  <TableCell className="whitespace-normal">{row.detail}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
