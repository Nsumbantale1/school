import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { pdfBuffer, workbookBuffer } from "@/lib/instructor-management/reports";
import { isInstructorStatus } from "@/lib/instructor-management/roster";
import { appointmentReportRows, qualificationReportRows, reportRows } from "@/lib/instructor-management/store";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const params = new URL(request.url).searchParams;
  const format = params.get("format");
  const statusParam = params.get("status") ?? "";
  const kind = params.get("kind");
  const rows = kind === "qualifications"
    ? await qualificationReportRows()
    : kind === "appointments"
      ? await appointmentReportRows()
      : await reportRows(isInstructorStatus(statusParam) ? statusParam : undefined);
  if (format === "pdf") {
    const body = await pdfBuffer(rows);
    return new NextResponse(new Uint8Array(body), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": "attachment; filename=\"sofa-instructors.pdf\"",
      },
    });
  }

  const body = await workbookBuffer(rows);
  return new NextResponse(new Uint8Array(body), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": "attachment; filename=\"sofa-instructors.xlsx\"",
    },
  });
}
