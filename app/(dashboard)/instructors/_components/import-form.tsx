"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { commitInstructorImport, previewInstructorImport } from "../actions";

type Preview = {
  people: number;
  newPersonnel: number;
  newInstructors: number;
  duplicates: { ano: string; name: string }[];
  missingComputerNumber: { ano: string; name: string }[];
  skipped: number;
};

export function ImportForm() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function onPreview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);
    const result = await previewInstructorImport(new FormData(event.currentTarget));
    setPending(false);
    if (!result.success) {
      setPreview(null);
      setError(result.error);
      return;
    }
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
    toast.success(`Added ${result.result.addedInstructors} instructor profiles.`);
    router.push("/instructors");
    router.refresh();
  }

  return (
    <div className="max-w-3xl space-y-4">
      <form onSubmit={onPreview} className="space-y-3">
        <input name="file" type="file" accept=".xls,.xlsx" required className="block text-sm" />
        <Button type="submit" disabled={pending} variant="outline">Preview</Button>
      </form>
      {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
      {preview ? (
        <div className="space-y-3 rounded-xl border p-4">
          <p className="text-sm">{preview.people} personnel rows. {preview.skipped} summary rows skipped. {preview.newPersonnel} new people, of whom {preview.newInstructors} have a Mkufunzi appointment and will get an instructor profile.</p>
          <p className="text-sm">{preview.duplicates.length} duplicates will be left unchanged. {preview.missingComputerNumber.length} rows have no C/NO and will be skipped.</p>
          {preview.duplicates.slice(0, 8).map((row) => (
            <p key={row.ano} className="text-xs text-muted-foreground">Duplicate {row.ano} {row.name}</p>
          ))}
          {preview.missingComputerNumber.slice(0, 8).map((row) => (
            <p key={`cno-${row.ano}`} className="text-xs text-muted-foreground">Missing C/NO {row.ano} {row.name}</p>
          ))}
          <form onSubmit={onCommit} className="space-y-3">
            <input name="file" type="file" accept=".xls,.xlsx" required className="block text-sm" />
            <Button type="submit" disabled={pending}>Import new rows</Button>
          </form>
        </div>
      ) : null}
    </div>
  );
}
