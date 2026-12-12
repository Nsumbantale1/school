import { eq, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { instructors, type InstructorRow } from "@/lib/db/schema";
import { SEED } from "./seed";
import type { Instructor } from "./types";

let ready: Promise<void> | null = null;

/** Create the instructors table on the database this server is using, then load the nominal roll once. */
export function ensureInstructors(): Promise<void> {
  if (!ready) {
    ready = (async () => {
      await db.execute(sql`
        CREATE TABLE IF NOT EXISTS instructors (
          id varchar(80) PRIMARY KEY,
          sno text NOT NULL,
          army_number text NOT NULL DEFAULT '',
          rank text NOT NULL,
          first_name text NOT NULL,
          middle_name text NOT NULL DEFAULT '',
          surname text NOT NULL,
          appointment text NOT NULL DEFAULT '',
          trade text NOT NULL DEFAULT '',
          education text NOT NULL DEFAULT '',
          marital_status text NOT NULL DEFAULT '',
          unit text NOT NULL DEFAULT '',
          remarks text NOT NULL DEFAULT '',
          archived boolean NOT NULL DEFAULT false,
          source varchar(10) NOT NULL DEFAULT 'seed',
          created_at timestamptz NOT NULL DEFAULT now(),
          updated_at timestamptz NOT NULL DEFAULT now()
        )
      `);
      await db.execute(sql`
        CREATE INDEX IF NOT EXISTS idx_instructors_rank ON instructors (rank)
      `);
      await db.execute(sql`
        CREATE INDEX IF NOT EXISTS idx_instructors_surname ON instructors (surname)
      `);
      await db.execute(sql`
        CREATE INDEX IF NOT EXISTS idx_instructors_archived ON instructors (archived)
      `);

      const existing = await db.select({ id: instructors.id }).from(instructors);
      const have = new Set(existing.map((row) => row.id));
      const missing = SEED.filter((record) => !have.has(record.id)).map(toInsert);
      for (let index = 0; index < missing.length; index += 80) {
        await db
          .insert(instructors)
          .values(missing.slice(index, index + 80))
          .onConflictDoNothing();
      }
    })().catch((error) => {
      ready = null;
      throw error;
    });
  }
  return ready;
}

function toInsert(record: Instructor) {
  return {
    id: record.id,
    sno: record.sno,
    armyNumber: record.ano,
    rank: record.rank,
    firstName: record.firstName,
    middleName: record.middleName,
    surname: record.surname,
    appointment: record.appointment,
    trade: record.trade,
    education: record.education,
    maritalStatus: record.maritalStatus,
    unit: record.unit,
    remarks: record.remarks,
    archived: record.archived,
    source: record.source,
  };
}

export function rowToInstructor(row: InstructorRow): Instructor {
  return {
    id: row.id,
    sno: row.sno,
    ano: row.armyNumber,
    rank: row.rank,
    firstName: row.firstName,
    middleName: row.middleName,
    surname: row.surname,
    appointment: row.appointment,
    trade: row.trade,
    education: row.education,
    maritalStatus: row.maritalStatus,
    unit: row.unit,
    remarks: row.remarks,
    archived: row.archived,
    source: row.source === "added" ? "added" : "seed",
  };
}

export async function listInstructors(): Promise<Instructor[]> {
  await ensureInstructors();
  const rows = await db.select().from(instructors);
  return rows.map(rowToInstructor);
}

export async function getInstructor(id: string): Promise<Instructor | null> {
  await ensureInstructors();
  const [row] = await db
    .select()
    .from(instructors)
    .where(eq(instructors.id, id))
    .limit(1);
  return row ? rowToInstructor(row) : null;
}

export async function insertInstructor(record: Instructor): Promise<void> {
  await ensureInstructors();
  await db.insert(instructors).values({
    ...toInsert(record),
    source: "added",
    archived: false,
  });
}

export async function saveInstructor(record: Instructor): Promise<void> {
  await ensureInstructors();
  await db
    .update(instructors)
    .set({
      sno: record.sno,
      armyNumber: record.ano,
      rank: record.rank,
      firstName: record.firstName,
      middleName: record.middleName,
      surname: record.surname,
      appointment: record.appointment,
      trade: record.trade,
      education: record.education,
      maritalStatus: record.maritalStatus,
      unit: record.unit,
      remarks: record.remarks,
      updatedAt: new Date(),
    })
    .where(eq(instructors.id, record.id));
}

export async function setInstructorArchived(
  id: string,
  archived: boolean,
): Promise<void> {
  await ensureInstructors();
  await db
    .update(instructors)
    .set({ archived, updatedAt: new Date() })
    .where(eq(instructors.id, id));
}
