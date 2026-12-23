"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ROSTER_FIELDS, type ColumnMapping } from "@/lib/instructor-management/roster";
import { commitInstructorImport, previewInstructorImport } from "../actions";

type Preview = {
  people: number;
  newPersonnel: number;
  newInstructors: number;
  duplicates: { ano: string; name: string }[];
  missingComputerNumber: { ano: string; name: string }[];
  skipped: number;
};

const FIELD_LABEL: Record<(typeof ROSTER_FIELDS)[number], string> = {
  sno: "S/NO",
  ano: "A/NO",
  rank: "Rank",
  firstName: "First name",
  middleName: "Middle name",
  surname: "Surname",
  appointment: "Appointment",
  computerNumber: "C/NO",
  trade: "Trade",
  education: "Education",
  maritalStatus: "M/S",
  unit: "Unit",
  remarks: "Remarks",
};

export function ImportForm() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [headers, setHeaders] = useState<string[]>([]);
  const [mapping, setMapping] = useState<ColumnMapping>({});
  const [summary, setSummary] = useState<string | null>(null);

  async function onPreview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);
    setSummary(null);
    const result = await previewInstructorImport(new FormData(event.currentTarget));
    setPending(false);
    if (!result.success) {
      setPreview(null);
      setError(result.error ?? null);
      if ("headers" in result && result.headers) setHeaders(result.headers);
      if ("mapping" in result && result.mapping) setMapping(result.mapping);
      return;
    }
    setHeaders(result.headers);
    setMapping(result.mapping);
    setPreview(result.preview);
  }

  async function onCommit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    const result = await commitInstructorImport(new FormData(event.currentTarget));
    setPending(false);
    if (!result.success) {
      toast.error(result.error);
      return;
    }
    const text = `Added ${result.result.addedPersonnel} personnel and ${result.result.addedInstructors} instructor profiles. ${result.result.skippedDuplicates} duplicates were left unchanged.`;
    setSummary(text);
    toast.success(text);
    router.refresh();
  }

  return (
    <div className="max-w-3xl space-y-4">
      <p className="text-sm"><a className="underline" href="/api/instructors/template">Download Excel template</a></p>
      <form onSubmit={onPreview} className="space-y-3">
        <input name="file" type="file" accept=".xls,.xlsx" required className="block text-sm" />
        {headers.length > 0 ? (
          <div className="grid gap-2 sm:grid-cols-2">
            {ROSTER_FIELDS.map((field) => (
              <label key={field} className="text-sm">
                {FIELD_LABEL[field]}
                <select name={`map_${field}`} defaultValue={mapping[field] ?? ""} className="border-input bg-background mt-1 h-9 w-full rounded-lg border px-2 text-sm">
                  <option value="">Not mapped</option>
                  {headers.map((header, index) => (
                    <option key={`${field}-${index}`} value={index}>{header || `Column ${index + 1}`}</option>
                  ))}
                </select>
              </label>
            ))}
          </div>
        ) : null}
        <Button type="submit" disabled={pending} variant="outline">Preview</Button>
      </form>
      {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
      {preview ? (
        <div className="space-y-3 rounded-xl border p-4">
          <p className="text-sm">{preview.people} personnel rows. {preview.skipped} summary rows skipped. {preview.newPersonnel} new people, of whom {preview.newInstructors} have a Mkufunzi appointment and will get an instructor profile.</p>
          <p className="text-sm">{preview.duplicates.length} duplicates will be left unchanged. Existing personnel are not overwritten. {preview.missingComputerNumber.length} rows have no C/NO and will be skipped.</p>
          {preview.duplicates.slice(0, 8).map((row) => (
            <p key={row.ano} className="text-xs text-muted-foreground">Duplicate {row.ano} {row.name}</p>
          ))}
          {preview.missingComputerNumber.slice(0, 8).map((row) => (
            <p key={`cno-${row.ano}`} className="text-xs text-muted-foreground">Missing C/NO {row.ano} {row.name}</p>
          ))}
          <form onSubmit={onCommit} className="space-y-3">
            <input name="file" type="file" accept=".xls,.xlsx" required className="block text-sm" />
            {ROSTER_FIELDS.map((field) => (
              <input key={field} type="hidden" name={`map_${field}`} value={mapping[field] ?? ""} />
            ))}
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" required />
              I confirm this import. Existing personnel will not be overwritten.
            </label>
            <Button type="submit" disabled={pending}>Import new rows</Button>
          </form>
        </div>
      ) : null}
      {summary ? <p className="text-sm">{summary}</p> : null}
    </div>
  );
}
