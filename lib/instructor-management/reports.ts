import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import * as XLSX from "xlsx";

export async function workbookBuffer(rows: Record<string, string>[]) {
  const book = XLSX.utils.book_new();
  const sheet = XLSX.utils.json_to_sheet(rows);
  XLSX.utils.book_append_sheet(book, sheet, "Instructors");
  return XLSX.write(book, { type: "buffer", bookType: "xlsx" }) as Buffer;
}

export async function pdfBuffer(rows: Record<string, string>[]) {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const headers = rows[0] ? Object.keys(rows[0]) : ["Army number", "Name"];
  const pageWidth = 842;
  const pageHeight = 595;
  const margin = 32;
  const columns = headers.slice(0, 8);
  const colWidth = (pageWidth - margin * 2) / columns.length;
  let page = pdf.addPage([pageWidth, pageHeight]);
  let y = pageHeight - margin;

  function drawHeader() {
    page.drawRectangle({ x: 0, y: pageHeight - 28, width: pageWidth, height: 28, color: rgb(0.11, 0.16, 0.28) });
    page.drawText("School of Field Artillery — Instructor registry", {
      x: margin,
      y: pageHeight - 18,
      size: 11,
      font: bold,
      color: rgb(1, 1, 1),
    });
    y = pageHeight - 48;
    columns.forEach((header, index) => {
      page.drawText(header.slice(0, 18), {
        x: margin + index * colWidth,
        y,
        size: 8,
        font: bold,
        color: rgb(0.12, 0.42, 0.28),
      });
    });
    y -= 14;
  }

  drawHeader();
  for (const row of rows) {
    if (y < margin + 16) {
      page = pdf.addPage([pageWidth, pageHeight]);
      drawHeader();
    }
    columns.forEach((header, index) => {
      page.drawText(String(row[header] ?? "").slice(0, 22), {
        x: margin + index * colWidth,
        y,
        size: 8,
        font,
        color: rgb(0.1, 0.12, 0.16),
      });
    });
    y -= 12;
  }
  if (rows.length === 0) {
    page.drawText("No instructor profiles.", { x: margin, y, size: 10, font });
  }
  return Buffer.from(await pdf.save());
}
