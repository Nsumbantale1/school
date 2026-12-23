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
import { canManageInstructors } from "@/lib/auth/guards";
import { listAppointmentHistory, listAppointmentTitles, loadInstructorRecords } from "@/lib/instructor-management/store";
import { addAppointmentTitleAction } from "../actions";

export default async function InstructorAppointmentsPage() {
  const [user, titles, records, history] = await Promise.all([
    getSessionUser(),
    listAppointmentTitles(),
    loadInstructorRecords(),
    listAppointmentHistory(),
  ]);
  const canManage = Boolean(user && canManageInstructors(user.role));
  return (
    <div className="space-y-6">
      <PageHeader title="Appointments" description="Current appointments come from the personnel record. This page does not keep a promotion history.">
        <Button asChild variant="outline"><Link href="/instructors/categories">Categories</Link></Button>
      </PageHeader>
      {canManage ? (
        <form action={addAppointmentTitleAction} className="flex max-w-xl gap-2">
          <Input name="name" placeholder="Appointment title" required />
          <Button type="submit">Add</Button>
        </form>
      ) : null}
      <Card>
        <CardHeader><CardTitle>Appointment titles</CardTitle></CardHeader>
        <CardContent>
          {titles.length === 0 ? (
            <p className="text-sm text-muted-foreground">No appointment titles yet.</p>
          ) : (
            <ul className="list-disc space-y-1 pl-5 text-sm">
              {titles.map((item) => <li key={item.id}>{item.name}</li>)}
            </ul>
          )}
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Current appointments</CardTitle></CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Army No</TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Appointment</TableHead>
                <TableHead>Category</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {records.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>{row.armyNumber}</TableCell>
                  <TableCell><Link href={`/instructors/${row.id}`} className="hover:underline">{row.rank} {row.name}</Link></TableCell>
                  <TableCell className="whitespace-normal">{row.appointment || "—"}</TableCell>
                  <TableCell>{row.category || "—"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Appointment history</CardTitle></CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Instructor</TableHead>
                <TableHead>Title</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Effective</TableHead>
                <TableHead>End</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Remarks</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {history.length === 0 ? (
                <TableRow><TableCell colSpan={7} className="py-8 text-center text-muted-foreground">No appointment history yet.</TableCell></TableRow>
              ) : history.map((row) => (
                <TableRow key={row.id}>
                  <TableCell><Link href={`/instructors/${row.instructorId}?tab=appointment`} className="hover:underline">{row.rank} {row.firstName} {row.surname}</Link></TableCell>
                  <TableCell>{row.title}</TableCell>
                  <TableCell>{row.category || "—"}</TableCell>
                  <TableCell>{row.effectiveDate}</TableCell>
                  <TableCell>{row.endDate || "—"}</TableCell>
                  <TableCell>{row.status}</TableCell>
                  <TableCell className="whitespace-normal">{row.remarks || "—"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
