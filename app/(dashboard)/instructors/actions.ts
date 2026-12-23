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
  addAppointmentTitle,
  addCategory,
  addSpecialization,
  recordInstructorAudit,
  saveInstructorProfilePhoto,
  setInstructorSpecializations,
  changeInstructorStatus,
  deleteCategory,
  lookupPersonnelByArmyNumber,
  saveInstructorRegistrationDetails,
  setCategoryActive,
  setInstructorStatus,
  updateCategory,
  updateInstructor,
  addInstructorAppointment,
} from "@/lib/instructor-management/store";
import {
  detectRosterHeaders,
  isInstructorStatus,
  parseRosterRows,
  parseRosterRowsWithMapping,
  ROSTER_FIELDS,
  type ColumnMapping,
  type InstructorStatus,
  type NominalPerson,
} from "@/lib/instructor-management/roster";
import * as XLSX from "xlsx";

function refresh(id?: number) {
  revalidatePath("/instructors", "layout");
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

async function sheetRows(file: File) {
  const buffer = Buffer.from(await file.arrayBuffer());
  const workbook = XLSX.read(buffer, { type: "buffer" });
  const sheetName =
    workbook.SheetNames.find((name) => name.toUpperCase().includes("MSURURU")) ?? workbook.SheetNames[0];
  if (!sheetName) return { error: "The workbook has no sheets." as const };
  const rows = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName], {
    header: 1,
    defval: "",
  }) as unknown[][];
  return { rows };
}

function mappingFromForm(formData: FormData): ColumnMapping | null {
  const mapping: ColumnMapping = {};
  let any = false;
  for (const field of ROSTER_FIELDS) {
    const raw = formData.get(`map_${field}`);
    if (typeof raw === "string" && raw !== "") {
      mapping[field] = Number(raw);
      any = true;
    }
  }
  return any ? mapping : null;
}

async function rowsFromFile(file: File, formData?: FormData) {
  const sheet = await sheetRows(file);
  if ("error" in sheet) return sheet;
  const detected = detectRosterHeaders(sheet.rows);
  const submitted = formData ? mappingFromForm(formData) : null;
  const mapping = submitted ?? detected?.mapping;
  const headerAt = detected?.headerAt ?? 0;
  if (!mapping || mapping.ano == null || mapping.rank == null) {
    return {
      error: "Map the workbook columns before previewing." as const,
      headers: detected?.headers ?? (sheet.rows[0] ?? []).map((cell) => String(cell ?? "")),
      mapping: detected?.mapping ?? {},
    };
  }
  const parsed = submitted
    ? parseRosterRowsWithMapping(sheet.rows, mapping, headerAt)
    : parseRosterRows(sheet.rows);
  if (parsed.people.length === 0) {
    return { error: "The sheet needs army number, rank, names, and C/NO." as const };
  }
  return { parsed, headers: detected?.headers ?? [], mapping };
}

export async function lookupPersonnelAction(armyNumber: string) {
  await requireRole(["admin"]);
  return lookupPersonnelByArmyNumber(armyNumber);
}

export async function createInstructorAction(formData: FormData) {
  const user = await requireRole(["admin"]);
  const personnelId = Number(formData.get("personnelId") || 0);
  const person = readPerson(formData);
  const linked = personnelId ? null : await lookupPersonnelByArmyNumber(person.ano);
  if (linked?.instructorId) return { success: false as const, error: "This army number already has an instructor profile." };
  const result = personnelId
    ? await linkExistingPersonnel(personnelId)
    : linked
      ? await linkExistingPersonnel(linked.id)
      : await createInstructorFromPerson(person);
  if (!result.success) return result;
  const categoryRaw = Number(formData.get("categoryId") || 0);
  await saveInstructorRegistrationDetails(result.id, {
    designation: String(formData.get("designation") ?? ""),
    categoryId: categoryRaw > 0 ? categoryRaw : null,
    dateAppointed: String(formData.get("dateAppointed") ?? ""),
    remarks: String(formData.get("instructorRemarks") ?? ""),
    appointment: person.appointment || linked?.appointment || "",
  });
  const photo = formData.get("photo");
  if (photo instanceof File && photo.size > 0) await saveInstructorProfilePhoto(result.id, photo);
  await auditCreate(user, "instructor_profiles", String(result.id), {
    personnelId: personnelId || linked?.id || null,
  });
  await recordInstructorAudit(user, "create", result.id, "Instructor profile created.", "", person.ano || String(linked?.armyNumber ?? ""));
  refresh(result.id);
  return result;
}

export async function promotePersonnelAction(personnelId: number) {
  const user = await requireRole(["admin"]);
  const result = await linkExistingPersonnel(personnelId);
  if (!result.success) return result;
  await auditCreate(user, "instructor_profiles", String(result.id), { personnelId });
  await recordInstructorAudit(user, "create", result.id, "Personnel added to instructors.", "", String(personnelId));
  refresh(result.id);
  return result;
}

export async function updateInstructorAction(id: number, formData: FormData) {
  const user = await requireRole(["admin", "chief_instructor"]);
  const categoryRaw = Number(formData.get("categoryId") || 0);
  const result = await updateInstructor(id, readPerson(formData), "active", categoryRaw > 0 ? categoryRaw : null);
  if (!result.success) return result;
  const specializationIds = formData.getAll("specializationId").map((value) => Number(value)).filter((value) => value > 0);
  await setInstructorSpecializations(id, specializationIds);
  await saveInstructorRegistrationDetails(id, {
    designation: String(formData.get("designation") ?? ""),
    categoryId: categoryRaw > 0 ? categoryRaw : null,
    dateAppointed: String(formData.get("dateAppointed") ?? ""),
    remarks: String(formData.get("instructorRemarks") ?? ""),
    appointment: "",
  });
  await auditUpdate(user, "instructor_profiles", String(id), {}, { categoryId: categoryRaw || null });
  await recordInstructorAudit(user, "update", id, "Instructor record updated.");
  refresh(id);
  return { success: true as const };
}

export async function setInstructorStatusAction(formData: FormData) {
  const user = await requireRole(["admin"]);
  const id = Number(formData.get("id"));
  const statusValue = String(formData.get("status") ?? "");
  if (!id || !isInstructorStatus(statusValue)) return;
  const result = await changeInstructorStatus(id, {
    status: statusValue,
    effectiveDate: String(formData.get("effectiveDate") ?? ""),
    reason: String(formData.get("reason") ?? ""),
    destinationUnit: String(formData.get("destinationUnit") ?? ""),
    remarks: String(formData.get("remarks") ?? ""),
    confirmed: formData.get("confirmed") === "1",
    userId: user.userId,
    userName: user.name,
  });
  if (!result.success) return;
  await auditUpdate(user, "instructor_profiles", String(id), { status: result.previous }, { status: statusValue });
  await recordInstructorAudit(
    user,
    "status",
    id,
    `Status changed from ${result.previous} to ${statusValue}.`,
    result.previous,
    statusValue,
  );
  refresh(id);
}

export async function saveInstructorPhotoAction(formData: FormData) {
  const user = await requireRole(["admin", "chief_instructor"]);
  const id = Number(formData.get("id"));
  const file = formData.get("photo");
  if (!id || !(file instanceof File)) return;
  const result = await saveInstructorProfilePhoto(id, file);
  if (!result.success) return;
  await recordInstructorAudit(user, "photo", id, "Profile photo updated.");
  refresh(id);
}

export async function addCategoryAction(formData: FormData) {
  const user = await requireRole(["admin", "chief_instructor"]);
  const result = await addCategory(String(formData.get("name") ?? ""));
  if (!result.success) return;
  await recordInstructorAudit(user, "category", null, `Category added: ${String(formData.get("name") ?? "").trim()}`, "", String(formData.get("name") ?? "").trim());
  refresh();
}

export async function updateCategoryAction(formData: FormData) {
  const user = await requireRole(["admin", "chief_instructor"]);
  const id = Number(formData.get("id"));
  const name = String(formData.get("name") ?? "");
  const result = await updateCategory(id, name);
  if (!result.success) return;
  await recordInstructorAudit(user, "category", null, "Category renamed.", String(formData.get("previous") ?? ""), name.trim());
  refresh();
}

export async function setCategoryActiveAction(formData: FormData) {
  const user = await requireRole(["admin", "chief_instructor"]);
  const id = Number(formData.get("id"));
  const active = formData.get("active") === "1";
  await setCategoryActive(id, active);
  await recordInstructorAudit(user, "category", null, active ? "Category activated." : "Category deactivated.", active ? "inactive" : "active", active ? "active" : "inactive");
  refresh();
}

export async function deleteCategoryAction(formData: FormData) {
  const user = await requireRole(["admin", "chief_instructor"]);
  const id = Number(formData.get("id"));
  const result = await deleteCategory(id);
  await recordInstructorAudit(
    user,
    "category",
    null,
    result.deactivated ? "Used category deactivated instead of deleted." : "Unused category deleted.",
  );
  refresh();
}

export async function addInstructorAppointmentAction(instructorId: number, formData: FormData) {
  const user = await requireRole(["admin"]);
  const categoryRaw = Number(formData.get("categoryId") || 0);
  const result = await addInstructorAppointment(instructorId, {
    title: String(formData.get("title") ?? ""),
    categoryId: categoryRaw > 0 ? categoryRaw : null,
    effectiveDate: String(formData.get("effectiveDate") ?? ""),
    endDate: String(formData.get("endDate") ?? ""),
    remarks: String(formData.get("remarks") ?? ""),
  });
  if (!result.success) return;
  await recordInstructorAudit(user, "appointment", instructorId, "Appointment recorded.", "", String(formData.get("title") ?? "").trim());
  refresh(instructorId);
}

export async function addSpecializationAction(formData: FormData) {
  const user = await requireRole(["admin", "chief_instructor"]);
  const result = await addSpecialization(String(formData.get("name") ?? ""));
  if (!result.success) return;
  await recordInstructorAudit(user, "specialization", null, `Specialization added: ${String(formData.get("name") ?? "").trim()}`);
  refresh();
}

export async function addAppointmentTitleAction(formData: FormData) {
  const user = await requireRole(["admin"]);
  const result = await addAppointmentTitle(String(formData.get("name") ?? ""));
  if (!result.success) return;
  await recordInstructorAudit(user, "appointment", null, `Appointment title added: ${String(formData.get("name") ?? "").trim()}`);
  refresh();
}

export async function addQualificationAction(instructorId: number, formData: FormData) {
  const read = (key: string) => String(formData.get(key) ?? "");
  const user = await requireRole(["admin", "chief_instructor"]);
  const result = await addQualification(instructorId, {
    title: read("title"),
    institution: read("institution"),
    yearCompleted: read("yearCompleted"),
    notes: read("notes"),
    qualificationType: read("qualificationType"),
    specialization: read("specialization"),
    verificationStatus: read("verificationStatus"),
  });
  await recordInstructorAudit(user, "qualification", instructorId, `Qualification added: ${read("title").trim()}`, "", read("title").trim());
  refresh(instructorId);
  return result;
}

export async function removeQualificationAction(formData: FormData) {
  const user = await requireRole(["admin", "chief_instructor"]);
  const instructorId = Number(formData.get("instructorId"));
  await removeQualification(Number(formData.get("id")));
  await recordInstructorAudit(user, "qualification", instructorId, "Qualification removed.");
  refresh(instructorId);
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
  const parsed = await rowsFromFile(file, formData);
  if (!("parsed" in parsed) || !parsed.parsed) {
    return {
      success: false as const,
      error: "error" in parsed ? parsed.error : "The sheet could not be read.",
      headers: "headers" in parsed ? parsed.headers : [],
      mapping: "mapping" in parsed ? parsed.mapping : {},
    };
  }
  const preview = await previewImport(parsed.parsed.people, parsed.parsed.skipped);
  return { success: true as const, preview, headers: parsed.headers, mapping: parsed.mapping };
}

export async function commitInstructorImport(formData: FormData) {
  const user = await requireRole(["admin"]);
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return { success: false as const, error: "Choose an Excel workbook." };
  }
  const parsed = await rowsFromFile(file, formData);
  if (!("parsed" in parsed) || !parsed.parsed) {
    return { success: false as const, error: "error" in parsed ? parsed.error : "The sheet could not be read." };
  }
  const result = await commitImport(parsed.parsed.people);
  await auditCreate(user, "school_personnel", "import", result);
  await recordInstructorAudit(
    user,
    "import",
    null,
    `Import added ${result.addedPersonnel} personnel and ${result.addedInstructors} instructor profiles. Duplicates were left unchanged.`,
  );
  refresh();
  return { success: true as const, result };
}
