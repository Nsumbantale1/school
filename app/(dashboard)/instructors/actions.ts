"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth/guards";
import {
  auditCreate,
  auditUpdate,
  getChangedFields,
} from "@/lib/utils/audit";
import {
  createId,
  instructorPath,
  readInstructorFields,
  validateInstructor,
} from "@/lib/instructors/roster";
import {
  getInstructor,
  insertInstructor,
  listInstructors,
  saveInstructor,
  setInstructorArchived,
} from "@/lib/instructors/store";

function revalidateInstructor(id: string) {
  revalidatePath("/instructors");
  revalidatePath(instructorPath(id));
  revalidatePath(instructorPath(id, "/edit"));
}

export async function createInstructor(formData: FormData) {
  const user = await requireRole(["admin"]);
  const draft = readInstructorFields(formData, createId(), "added", false);
  const existing = await listInstructors();
  const message = validateInstructor(draft, existing);
  if (message) return { success: false as const, error: message };

  try {
    await insertInstructor(draft);
    await auditCreate(user, "instructors", draft.id, {
      armyNumber: draft.ano,
      rank: draft.rank,
      name: `${draft.firstName} ${draft.surname}`.trim(),
      appointment: draft.appointment,
      unit: draft.unit,
    });
    revalidateInstructor(draft.id);
    return { success: true as const, id: draft.id };
  } catch (error) {
    return { success: false as const, error: (error as Error).message };
  }
}

export async function updateInstructor(id: string, formData: FormData) {
  const user = await requireRole(["admin"]);
  const current = await getInstructor(id);
  if (!current) return { success: false as const, error: "Instructor not found." };

  const draft = readInstructorFields(
    formData,
    id,
    current.source,
    current.archived,
  );
  const existing = await listInstructors();
  const message = validateInstructor(draft, existing);
  if (message) return { success: false as const, error: message };

  try {
    await saveInstructor(draft);
    const changes = getChangedFields(
      { ...current },
      { ...draft },
    );
    await auditUpdate(user, "instructors", id, changes.old, changes.new);
    revalidateInstructor(id);
    return { success: true as const, id };
  } catch (error) {
    return { success: false as const, error: (error as Error).message };
  }
}

export async function archiveInstructor(id: string) {
  const user = await requireRole(["admin"]);
  const current = await getInstructor(id);
  if (!current) return { success: false as const, error: "Instructor not found." };

  try {
    await setInstructorArchived(id, true);
    await auditUpdate(
      user,
      "instructors",
      id,
      { archived: current.archived },
      { archived: true },
    );
    revalidateInstructor(id);
    return { success: true as const };
  } catch (error) {
    return { success: false as const, error: (error as Error).message };
  }
}

export async function restoreInstructor(id: string) {
  const user = await requireRole(["admin"]);
  const current = await getInstructor(id);
  if (!current) return { success: false as const, error: "Instructor not found." };

  try {
    await setInstructorArchived(id, false);
    await auditUpdate(
      user,
      "instructors",
      id,
      { archived: current.archived },
      { archived: false },
    );
    revalidateInstructor(id);
    return { success: true as const };
  } catch (error) {
    return { success: false as const, error: (error as Error).message };
  }
}
