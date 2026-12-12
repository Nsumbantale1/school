"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { instructorPath } from "@/lib/instructors/roster";
import type { Instructor } from "@/lib/instructors/types";
import { createInstructor, updateInstructor } from "../actions";

type Suggestions = {
  rank: string[];
  appointment: string[];
  trade: string[];
  education: string[];
  unit: string[];
};

export function InstructorForm({
  initial,
  suggestions,
}: {
  initial: Instructor;
  suggestions: Suggestions;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isEditing = initial.id !== "";

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);
    const formData = new FormData(event.currentTarget);
    const result = isEditing
      ? await updateInstructor(initial.id, formData)
      : await createInstructor(formData);
    setPending(false);

    if (result.success) {
      toast.success(isEditing ? "Instructor updated." : "Instructor added.");
      router.push(instructorPath(result.id));
      return;
    }
    setError(result.error ?? "Could not save this instructor.");
    toast.error(result.error ?? "Could not save this instructor.");
  }

  return (
    <form onSubmit={handleSubmit} className="max-w-3xl space-y-4" autoComplete="off">
      {error ? (
        <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="S/NO" name="sno" defaultValue={initial.sno} required />
        <Field label="Army number" name="ano" defaultValue={initial.ano} />
        <Field
          label="Rank"
          name="rank"
          defaultValue={initial.rank}
          suggestions={suggestions.rank}
          required
        />
        <Field label="First name" name="firstName" defaultValue={initial.firstName} required />
        <Field label="Middle name" name="middleName" defaultValue={initial.middleName} />
        <Field label="Surname" name="surname" defaultValue={initial.surname} required />
        <Field
          label="Appointment"
          name="appointment"
          defaultValue={initial.appointment}
          suggestions={suggestions.appointment}
          wide
        />
        <Field
          label="Trade"
          name="trade"
          defaultValue={initial.trade}
          suggestions={suggestions.trade}
          wide
        />
        <Field
          label="Education"
          name="education"
          defaultValue={initial.education}
          suggestions={suggestions.education}
          wide
        />
        <div className="space-y-2">
          <Label htmlFor="maritalStatus">Marital status</Label>
          <select
            id="maritalStatus"
            name="maritalStatus"
            defaultValue={initial.maritalStatus}
            className="border-input bg-background h-10 w-full rounded-lg border px-2.5 text-sm"
          >
            <option value="">—</option>
            <option value="M">M</option>
            <option value="S">S</option>
            {initial.maritalStatus &&
            initial.maritalStatus !== "M" &&
            initial.maritalStatus !== "S" ? (
              <option value={initial.maritalStatus}>{initial.maritalStatus}</option>
            ) : null}
          </select>
        </div>
        <Field
          label="Unit"
          name="unit"
          defaultValue={initial.unit}
          suggestions={suggestions.unit}
        />
        <div className="space-y-2 sm:col-span-2">
          <Label htmlFor="remarks">Remarks</Label>
          <Textarea
            id="remarks"
            name="remarks"
            rows={3}
            defaultValue={initial.remarks}
          />
        </div>
      </div>

      <div className="flex gap-2">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save"}
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() =>
            router.push(isEditing ? instructorPath(initial.id) : "/instructors")
          }
        >
          Cancel
        </Button>
      </div>
    </form>
  );
}

function Field({
  label,
  name,
  defaultValue,
  suggestions,
  required,
  wide,
}: {
  label: string;
  name: string;
  defaultValue: string;
  suggestions?: string[];
  required?: boolean;
  wide?: boolean;
}) {
  const listId = suggestions && suggestions.length > 0 ? `${name}-suggestions` : undefined;
  return (
    <div className={wide ? "space-y-2 sm:col-span-2" : "space-y-2"}>
      <Label htmlFor={name}>{label}</Label>
      <Input
        id={name}
        name={name}
        required={required}
        defaultValue={defaultValue}
        list={listId}
        className="h-10"
      />
      {listId ? (
        <datalist id={listId}>
          {suggestions!.map((suggestion) => (
            <option key={suggestion} value={suggestion} />
          ))}
        </datalist>
      ) : null}
    </div>
  );
}
