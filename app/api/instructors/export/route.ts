import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { pdfBuffer, workbookBuffer } from "@/lib/instructor-management/reports";
import { reportRows } from "@/lib/instructor-management/store";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const format = new URL(request.url).searchParams.get("format");
  const rows = await reportRows();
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
