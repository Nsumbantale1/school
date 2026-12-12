"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { NominalPerson } from "@/lib/instructor-management/roster";
import { createInstructorAction, updateInstructorAction } from "../actions";

const fieldClass = "border-input bg-background h-9 w-full rounded-lg border px-2.5 text-sm";

export function InstructorForm({
  mode,
  instructorId,
  personnel,
  initial,
}: {
  mode: "create" | "edit";
  instructorId?: number;
  personnel: { id: number; label: string }[];
  initial?: NominalPerson & { availability?: "available" | "on_leave" };
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [personnelId, setPersonnelId] = useState("");

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);
    const formData = new FormData(event.currentTarget);
    const result = mode === "edit" && instructorId
      ? await updateInstructorAction(instructorId, formData)
      : await createInstructorAction(formData);
    setPending(false);
    if (!result.success) {
      setError(result.error);
      toast.error(result.error);
      return;
    }
    toast.success(mode === "edit" ? "Instructor updated." : "Instructor profile saved.");
    if (mode === "create" && "id" in result) router.push(`/instructors/${result.id}`);
    else router.push(`/instructors/${instructorId}`);
    router.refresh();
  }

  const value = initial;
  const linking = mode === "create" && personnelId !== "";

  return (
    <form onSubmit={onSubmit} className="max-w-3xl space-y-4">
      {error ? <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p> : null}
      {mode === "create" ? (
        <div className="space-y-2">
          <Label htmlFor="personnelId">Existing personnel</Label>
          <select id="personnelId" name="personnelId" className={fieldClass} value={personnelId} onChange={(event) => setPersonnelId(event.target.value)}>
            <option value="">New person</option>
            {personnel.map((person) => (
              <option key={person.id} value={person.id}>{person.label}</option>
            ))}
          </select>
          <p className="text-xs text-muted-foreground">Choosing a person links the instructor profile to that nominal-roll record. Leave this blank to add someone who is not on the roll yet.</p>
        </div>
      ) : null}
      {linking ? null : (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field name="sno" label="S/NO" defaultValue={value?.sno} required />
          <Field name="ano" label="Army number" defaultValue={value?.ano} required />
          <Field name="rank" label="Rank" defaultValue={value?.rank} required />
          <Field name="computerNumber" label="C/NO" defaultValue={value?.computerNumber} required />
          <Field name="firstName" label="First name" defaultValue={value?.firstName} required />
          <Field name="middleName" label="Middle name" defaultValue={value?.middleName} />
          <Field name="surname" label="Surname" defaultValue={value?.surname} required />
          <Field name="appointment" label="Appointment" defaultValue={value?.appointment} />
          <Field name="trade" label="Trade" defaultValue={value?.trade} />
          <Field name="education" label="Education" defaultValue={value?.education} />
          <div className="space-y-2">
            <Label htmlFor="maritalStatus">M/S</Label>
            <select id="maritalStatus" name="maritalStatus" className={fieldClass} defaultValue={value?.maritalStatus ?? ""}>
              <option value="">—</option>
              <option value="M">M</option>
              <option value="S">S</option>
            </select>
          </div>
          <Field name="unit" label="Unit" defaultValue={value?.unit || "SOFA"} />
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="remarks">Remarks</Label>
            <Textarea id="remarks" name="remarks" defaultValue={value?.remarks} />
          </div>
        </div>
      )}
      {mode === "edit" ? (
        <div className="space-y-2">
          <Label htmlFor="availability">Availability</Label>
          <select id="availability" name="availability" className={fieldClass} defaultValue={value?.availability ?? "available"}>
            <option value="available">Available</option>
            <option value="on_leave">On leave</option>
          </select>
        </div>
      ) : null}
      <Button type="submit" disabled={pending}>{pending ? "Saving…" : "Save"}</Button>
    </form>
  );
}

function Field({ name, label, defaultValue, required }: { name: string; label: string; defaultValue?: string; required?: boolean }) {
  return (
    <div className="space-y-2">
      <Label htmlFor={name}>{label}</Label>
      <Input id={name} name={name} required={required} defaultValue={defaultValue ?? ""} className="h-9" />
    </div>
  );
}
