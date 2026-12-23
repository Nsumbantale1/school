export const dynamic = "force-dynamic";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/page-header";
import { INSTRUCTOR_STATUSES, STATUS_LABEL } from "@/lib/instructor-management/roster";
import { instructorStatusCounts } from "@/lib/instructor-management/store";

export default async function InstructorReportsPage() {
  const counts = await instructorStatusCounts();
  const rows = [
    { label: "All instructors", status: "", count: counts.total },
    { label: STATUS_LABEL.active, status: "active", count: counts.active },
    { label: STATUS_LABEL.temporarily_unavailable, status: "temporarily_unavailable", count: counts.temporarilyUnavailable },
    { label: STATUS_LABEL.transferred, status: "transferred", count: counts.transferred },
    { label: STATUS_LABEL.retired, status: "retired", count: counts.retired },
  ];
  return (
    <div className="space-y-6">
      <PageHeader title="Instructor Reports" description="PDF and Excel reports are built from the instructor register." />
      <Card>
        <CardHeader><CardTitle>Download</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          {rows.map((row) => (
            <div key={row.label} className="flex flex-wrap items-center justify-between gap-2 border-b py-2">
              <p className="text-sm">{row.label}: {row.count}</p>
              <div className="flex gap-2">
                <Button asChild size="sm" variant="outline">
                  <a href={`/api/instructors/export?format=xlsx${row.status ? `&status=${row.status}` : ""}`}>Excel</a>
                </Button>
                <Button asChild size="sm" variant="outline">
                  <a href={`/api/instructors/export?format=pdf${row.status ? `&status=${row.status}` : ""}`}>PDF</a>
                </Button>
              </div>
            </div>
          ))}
          <div className="flex flex-wrap gap-2 border-b py-2">
            <p className="text-sm">Qualifications</p>
            <Button asChild size="sm" variant="outline"><a href="/api/instructors/export?format=xlsx&kind=qualifications">Excel</a></Button>
            <Button asChild size="sm" variant="outline"><a href="/api/instructors/export?format=pdf&kind=qualifications">PDF</a></Button>
          </div>
          <div className="flex flex-wrap gap-2 border-b py-2">
            <p className="text-sm">Appointments</p>
            <Button asChild size="sm" variant="outline"><a href="/api/instructors/export?format=xlsx&kind=appointments">Excel</a></Button>
            <Button asChild size="sm" variant="outline"><a href="/api/instructors/export?format=pdf&kind=appointments">PDF</a></Button>
          </div>
          <p className="text-xs text-muted-foreground">The instructor register export includes rank, trade, specialization, and appointment. Statuses used in these reports: {INSTRUCTOR_STATUSES.map((status) => STATUS_LABEL[status]).join(", ")}.</p>
          <Button asChild variant="outline"><a href="/instructors/registry">Print from the registry</a></Button>
        </CardContent>
      </Card>
    </div>
  );
}
