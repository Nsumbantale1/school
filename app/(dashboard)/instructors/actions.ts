"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth/guards";
import { auditCreate, auditUpdate } from "@/lib/utils/audit";
import {
  addAssignment,
  addAvailabilityPeriod,
  addPerformanceReview,
  addQualification,
  addTimetableSlot,
  commitImport,
  createInstructorFromPerson,
  linkExistingPersonnel,
  previewImport,
  removeAssignment,
  removeAvailabilityPeriod,
  removePerformanceReview,
  removeQualification,
  removeTimetableSlot,
  setInstructorActive,
  updateInstructor,
} from "@/lib/instructor-management/store";
import { parseRosterRows, type Availability, type NominalPerson } from "@/lib/instructor-management/roster";
import * as XLSX from "xlsx";

function refresh(id?: number) {
  revalidatePath("/instructors");
  if (id) revalidatePath(`/instructors/${id}`);
}

function readPerson(formData: FormData): NominalPerson {
  const read = (key: string) => {
    const value = formData.get(key);
    return typeof value === "string" ? value : "";
  };
  return {
    sno: read("sno"),
    ano: read("ano"),
    rank: read("rank"),
    firstName: read("firstName"),
    middleName: read("middleName"),
    surname: read("surname"),
    appointment: read("appointment"),
    computerNumber: read("computerNumber"),
    trade: read("trade"),
    education: read("education"),
    maritalStatus: read("maritalStatus"),
    unit: read("unit"),
    remarks: read("remarks"),
  };
}

async function rowsFromFile(file: File) {
  const buffer = Buffer.from(await file.arrayBuffer());
  const workbook = XLSX.read(buffer, { type: "buffer" });
  const sheetName =
    workbook.SheetNames.find((name) => name.toUpperCase().includes("MSURURU")) ?? workbook.SheetNames[0];
  if (!sheetName) return { error: "The workbook has no sheets." as const };
  const rows = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName], {
    header: 1,
    defval: "",
  }) as unknown[][];
  const parsed = parseRosterRows(rows);
  if (parsed.people.length === 0) {
    return { error: "The sheet needs the nominal-roll headers, including C/NO." as const };
  }
  return { parsed };
}

export async function createInstructorAction(formData: FormData) {
  const user = await requireRole(["admin"]);
  const personnelId = Number(formData.get("personnelId") || 0);
  const result = personnelId
    ? await linkExistingPersonnel(personnelId)
    : await createInstructorFromPerson(readPerson(formData));
  if (!result.success) return result;
  await auditCreate(user, "instructor_profiles", String(result.id), {
    personnelId: personnelId || null,
  });
  refresh(result.id);
  return result;
}

export async function updateInstructorAction(id: number, formData: FormData) {
  const user = await requireRole(["admin"]);
  const availability: Availability = formData.get("availability") === "on_leave" ? "on_leave" : "available";
  const result = await updateInstructor(id, readPerson(formData), availability);
  if (!result.success) return result;
  await auditUpdate(user, "instructor_profiles", String(id), {}, { availability });
  refresh(id);
  return { success: true as const };
}

export async function setInstructorActiveAction(formData: FormData) {
  const user = await requireRole(["admin"]);
  const id = Number(formData.get("id"));
  const isActive = formData.get("active") === "1";
  if (!id) return;
  await setInstructorActive(id, isActive);
  await auditUpdate(user, "instructor_profiles", String(id), { isActive: !isActive }, { isActive });
  refresh(id);
}

export async function addQualificationAction(instructorId: number, formData: FormData) {
  await requireRole(["admin"]);
  const read = (key: string) => String(formData.get(key) ?? "");
  const result = await addQualification(instructorId, {
    title: read("title"),
    institution: read("institution"),
    yearCompleted: read("yearCompleted"),
    notes: read("notes"),
  });
  refresh(instructorId);
  return result;
}

export async function removeQualificationAction(formData: FormData) {
  await requireRole(["admin"]);
  await removeQualification(Number(formData.get("id")));
  refresh(Number(formData.get("instructorId")));
}

export async function addAssignmentAction(instructorId: number, formData: FormData) {
  await requireRole(["admin"]);
  const endsOn = String(formData.get("endsOn") ?? "").trim();
  const result = await addAssignment(instructorId, {
    courseId: Number(formData.get("courseId")),
    intakeId: Number(formData.get("intakeId") || 0) || null,
    subjectId: Number(formData.get("subjectId") || 0) || null,
    duty: String(formData.get("duty") ?? ""),
    startsOn: String(formData.get("startsOn") ?? ""),
    endsOn: endsOn || null,
  });
  refresh(instructorId);
  return result;
}

export async function removeAssignmentAction(formData: FormData) {
  await requireRole(["admin"]);
  await removeAssignment(Number(formData.get("id")));
  refresh(Number(formData.get("instructorId")));
}

export async function addTimetableAction(instructorId: number, formData: FormData) {
  await requireRole(["admin"]);
  const result = await addTimetableSlot(instructorId, {
    courseId: Number(formData.get("courseId") || 0) || null,
    subjectName: String(formData.get("subjectName") ?? ""),
    sessionDate: String(formData.get("sessionDate") ?? ""),
    startsAt: String(formData.get("startsAt") ?? ""),
    endsAt: String(formData.get("endsAt") ?? ""),
    venue: String(formData.get("venue") ?? ""),
  });
  refresh(instructorId);
  return result;
}

export async function removeTimetableAction(formData: FormData) {
  await requireRole(["admin"]);
  await removeTimetableSlot(Number(formData.get("id")));
  refresh(Number(formData.get("instructorId")));
}

export async function addAvailabilityAction(instructorId: number, formData: FormData) {
  await requireRole(["admin"]);
  const result = await addAvailabilityPeriod(instructorId, {
    status: formData.get("status") === "on_leave" ? "on_leave" : "available",
    startsOn: String(formData.get("startsOn") ?? ""),
    endsOn: String(formData.get("endsOn") ?? ""),
    note: String(formData.get("note") ?? ""),
  });
  refresh(instructorId);
  return result;
}

export async function removeAvailabilityAction(formData: FormData) {
  await requireRole(["admin"]);
  await removeAvailabilityPeriod(Number(formData.get("id")));
  refresh(Number(formData.get("instructorId")));
}

export async function addPerformanceAction(instructorId: number, formData: FormData) {
  const user = await requireRole(["admin"]);
  const result = await addPerformanceReview(instructorId, {
    periodLabel: String(formData.get("periodLabel") ?? ""),
    score: String(formData.get("score") ?? ""),
    remarks: String(formData.get("remarks") ?? ""),
    recordedBy: user.userId,
  });
  refresh(instructorId);
  return result;
}

export async function removePerformanceAction(formData: FormData) {
  await requireRole(["admin"]);
  await removePerformanceReview(Number(formData.get("id")));
  refresh(Number(formData.get("instructorId")));
}

export async function previewInstructorImport(formData: FormData) {
  await requireRole(["admin"]);
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return { success: false as const, error: "Choose an Excel workbook." };
  }
  const parsed = await rowsFromFile(file);
  if ("error" in parsed) return { success: false as const, error: parsed.error };
  const preview = await previewImport(parsed.parsed.people, parsed.parsed.skipped);
  return { success: true as const, preview };
}

export async function commitInstructorImport(formData: FormData) {
  const user = await requireRole(["admin"]);
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return { success: false as const, error: "Choose an Excel workbook." };
  }
  const parsed = await rowsFromFile(file);
  if ("error" in parsed) return { success: false as const, error: parsed.error };
  const result = await commitImport(parsed.parsed.people);
  await auditCreate(user, "school_personnel", "import", result);
  refresh();
  return { success: true as const, result };
}
