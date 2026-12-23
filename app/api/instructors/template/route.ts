import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { canImportInstructors } from "@/lib/auth/permissions";
import * as XLSX from "xlsx";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!canImportInstructors(user.role)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const sheet = XLSX.utils.aoa_to_sheet([
    ["S/NO", "A/NO", "RANK", "FIRST NAME", "MIDDLE NAME", "SURNAME", "APPOINTMENT", "C/NO", "TRADE", "ELIMU", "M/S", "UNIT", "REMARKS"],
  ]);
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, sheet, "MSURURU");
  const body = XLSX.write(book, { type: "buffer", bookType: "xlsx" }) as Buffer;
  return new NextResponse(new Uint8Array(body), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": "attachment; filename=\"instructor-import-template.xlsx\"",
    },
  });
}
