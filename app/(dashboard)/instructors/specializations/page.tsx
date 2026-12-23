export const dynamic = "force-dynamic";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/page-header";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { getSessionUser } from "@/lib/auth";
import { canManageInstructorCategories } from "@/lib/auth/guards";
import { listSpecializations, loadInstructorRecords } from "@/lib/instructor-management/store";
import { addSpecializationAction } from "../actions";

export default async function InstructorSpecializationsPage() {
  const [user, specializations, records] = await Promise.all([
    getSessionUser(),
    listSpecializations(),
    loadInstructorRecords(),
  ]);
  const canManage = Boolean(user && canManageInstructorCategories(user.role));
  return (
    <div className="space-y-6">
      <PageHeader title="Specializations" description="Specialization names are maintained here and assigned on the instructor record." />
      {canManage ? (
        <form action={addSpecializationAction} className="flex max-w-xl gap-2">
          <Input name="name" placeholder="Specialization name" required />
          <Button type="submit">Add</Button>
        </form>
      ) : null}
      <Card>
        <CardHeader><CardTitle>Specialization list</CardTitle></CardHeader>
        <CardContent>
          {specializations.length === 0 ? (
            <p className="text-sm text-muted-foreground">No specializations have been added.</p>
          ) : (
            <ul className="list-disc space-y-1 pl-5 text-sm">
              {specializations.map((item) => <li key={item.id}>{item.name}</li>)}
            </ul>
          )}
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Instructors</CardTitle></CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Army No</TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Specializations</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {records.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>{row.armyNumber}</TableCell>
                  <TableCell><Link href={`/instructors/${row.id}`} className="hover:underline">{row.rank} {row.name}</Link></TableCell>
                  <TableCell className="whitespace-normal">{row.specializations || "—"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
