"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { NominalPerson } from "@/lib/instructor-management/roster";
import { createInstructorAction, lookupPersonnelAction, updateInstructorAction } from "../actions";

const fieldClass = "border-input bg-background h-9 w-full rounded-lg border px-2.5 text-sm";

export function InstructorForm({
  mode,
  instructorId,
  personnel,
  categories,
  specializations,
  selectedSpecializationIds,
  initial,
}: {
  mode: "create" | "edit";
  instructorId?: number;
  personnel: { id: number; label: string }[];
  categories: { id: number; name: string }[];
  specializations: { id: number; name: string }[];
  selectedSpecializationIds?: number[];
  initial?: NominalPerson & {
    categoryId?: number | null;
    designation?: string;
    dateAppointed?: string | null;
    instructorRemarks?: string;
  };
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [personnelId, setPersonnelId] = useState("");
  const [filled, setFilled] = useState(initial);
  const [lookupNote, setLookupNote] = useState("");

  async function onArmyBlur(armyNumber: string) {
    if (mode !== "create" || !armyNumber.trim()) return;
    const found = await lookupPersonnelAction(armyNumber);
    if (!found) {
      setLookupNote("No personnel record matches this army number. A new person will be registered.");
      return;
    }
    if (found.instructorId) {
      setLookupNote("This person already has an instructor profile.");
      return;
    }
    setPersonnelId(String(found.id));
    setFilled({
      sno: found.sno,
      ano: found.armyNumber,
      rank: found.rank,
      firstName: found.firstName,
      middleName: found.middleName,
      surname: found.surname,
      appointment: found.appointment,
      computerNumber: found.computerNumber,
      trade: found.trade,
      education: found.education,
      maritalStatus: "",
      unit: found.unit,
      remarks: found.remarks,
    });
    setLookupNote("Existing personnel retrieved. The personnel row will not be overwritten.");
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);
    const formData = new FormData(event.currentTarget);
    if (personnelId) formData.set("personnelId", personnelId);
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

  const value = filled;
  const linking = mode === "create" && personnelId !== "";
  const selected = new Set(selectedSpecializationIds ?? []);

  return (
    <form onSubmit={onSubmit} className="max-w-3xl space-y-6">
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
          <p className="text-xs text-muted-foreground">Choosing a person links the instructor profile to that nominal-roll record. Leave this blank to register someone who is not on the roll yet.</p>
        </div>
      ) : null}

      <section className="space-y-3">
        <h2 className="font-semibold">Personnel</h2>
        {linking && mode === "create" ? (
          <p className="text-sm text-muted-foreground">The linked personnel record will be used as it is.</p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field name="sno" label="S/NO" defaultValue={value?.sno} required />
            <div className="space-y-2">
              <Label htmlFor="ano">Army number</Label>
              <Input id="ano" name="ano" required defaultValue={value?.ano ?? ""} className="h-9" onBlur={(event) => onArmyBlur(event.target.value)} />
            </div>
            <Field name="rank" label="Rank" defaultValue={value?.rank} required />
            <Field name="computerNumber" label="C/NO" defaultValue={value?.computerNumber} required />
            <Field name="firstName" label="First name" defaultValue={value?.firstName} required />
            <Field name="middleName" label="Middle name" defaultValue={value?.middleName} />
            <Field name="surname" label="Surname" defaultValue={value?.surname} required />
            <Field name="trade" label="Trade" defaultValue={value?.trade} />
            <Field name="unit" label="Unit" defaultValue={value?.unit || "SOFA"} />
            <Field name="appointment" label="Appointment" defaultValue={value?.appointment} />
            <Field name="education" label="Education" defaultValue={value?.education} />
            {mode === "create" ? (
              <div className="space-y-2">
                <Label htmlFor="photo">Photo</Label>
                <Input id="photo" name="photo" type="file" accept="image/png,image/jpeg,image/webp" />
              </div>
            ) : null}
          </div>
        )}
        {lookupNote ? <p className="text-sm text-muted-foreground">{lookupNote}</p> : null}
      </section>

      <section className="space-y-3">
        <h2 className="font-semibold">Instructor details</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field name="designation" label="Designation" defaultValue={value?.designation} />
          <div className="space-y-2">
            <Label htmlFor="categoryId">Category</Label>
            <select id="categoryId" name="categoryId" className={fieldClass} defaultValue={value?.categoryId ? String(value.categoryId) : ""}>
              <option value="">No category</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>{category.name}</option>
              ))}
            </select>
          </div>
          <Field name="dateAppointed" label="Date appointed" defaultValue={value?.dateAppointed ?? ""} />
          <div className="space-y-2 sm:col-span-2">
            <Label>Specializations</Label>
            {specializations.length === 0 ? (
              <p className="text-sm text-muted-foreground">Add specialization names on the Specializations page first.</p>
            ) : specializations.map((item) => (
              <label key={item.id} className="flex items-center gap-2 text-sm">
                <input type="checkbox" name="specializationId" value={item.id} defaultChecked={selected.has(item.id)} />
                {item.name}
              </label>
            ))}
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="instructorRemarks">Remarks</Label>
            <Textarea id="instructorRemarks" name="instructorRemarks" defaultValue={value?.instructorRemarks} />
          </div>
        </div>
      </section>
      <Button type="submit" disabled={pending}>{pending ? "Saving…" : "Save"}</Button>
    </form>
  );
}

function Field({ name, label, defaultValue, required }: { name: string; label: string; defaultValue?: string; required?: boolean }) {
  return (
    <div className="space-y-2">
      <Label htmlFor={name}>{label}</Label>
      <Input id={name} name={name} type={name === "dateAppointed" ? "date" : "text"} required={required} defaultValue={defaultValue ?? ""} className="h-9" />
    </div>
  );
}
