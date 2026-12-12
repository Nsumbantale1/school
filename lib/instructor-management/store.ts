import { asc, eq, gte, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  courseIntakes,
  courseSubjects,
  courses,
  instructorAvailabilityPeriods,
  instructorCourseAssignments,
  instructorModuleSeed,
  instructorPerformanceReviews,
  instructorProfiles,
  instructorQualifications,
  instructorTimetableSlots,
  schoolPersonnel,
  students,
} from "@/lib/db/schema";
import { NOMINAL_ROLL } from "./nominal-roll";
import {
  anoKey,
  fullName,
  isInstructorAppointment,
  minutesBetween,
  preparePerson,
  previewPeople,
  slotConflict,
  validatePerson,
  workloadHours,
  type Availability,
  type NominalPerson,
  type RegistryRow,
} from "./roster";

let ready: Promise<void> | null = null;

export function schoolToday(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Dar_es_Salaam",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export function ensureInstructorModule(): Promise<void> {
  if (!ready) {
    ready = (async () => {
      await createTables();
      await seedNominalRollOnce();
      await linkExistingStudents();
    })().catch((error) => {
      ready = null;
      throw error;
    });
  }
  return ready;
}

async function createTables() {
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS school_personnel (
      id serial PRIMARY KEY,
      sno text NOT NULL DEFAULT '',
      army_number text NOT NULL,
      rank text NOT NULL,
      first_name text NOT NULL,
      middle_name text NOT NULL DEFAULT '',
      surname text NOT NULL,
      appointment text NOT NULL DEFAULT '',
      computer_number text NOT NULL DEFAULT '',
      trade text NOT NULL DEFAULT '',
      education text NOT NULL DEFAULT '',
      marital_status text NOT NULL DEFAULT '',
      unit text NOT NULL DEFAULT '',
      remarks text NOT NULL DEFAULT '',
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now()
    )
  `);
  await db.execute(sql`
    CREATE UNIQUE INDEX IF NOT EXISTS school_personnel_army_key
    ON school_personnel (upper(replace(army_number, ' ', '')))
  `);
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS instructor_profiles (
      id serial PRIMARY KEY,
      personnel_id integer NOT NULL UNIQUE REFERENCES school_personnel(id) ON DELETE CASCADE,
      student_army_number varchar(20) REFERENCES students(army_number) ON DELETE SET NULL,
      is_active boolean NOT NULL DEFAULT true,
      availability text NOT NULL DEFAULT 'available',
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now(),
      CONSTRAINT instructor_profiles_availability_check CHECK (availability IN ('available', 'on_leave'))
    )
  `);
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS instructor_qualifications (
      id serial PRIMARY KEY,
      instructor_id integer NOT NULL REFERENCES instructor_profiles(id) ON DELETE CASCADE,
      title text NOT NULL,
      institution text NOT NULL DEFAULT '',
      year_completed text NOT NULL DEFAULT '',
      notes text NOT NULL DEFAULT '',
      created_at timestamptz NOT NULL DEFAULT now()
    )
  `);
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS instructor_course_assignments (
      id serial PRIMARY KEY,
      instructor_id integer NOT NULL REFERENCES instructor_profiles(id) ON DELETE CASCADE,
      course_id integer NOT NULL REFERENCES courses(course_id) ON DELETE CASCADE,
      intake_id integer REFERENCES course_intakes(intake_id) ON DELETE SET NULL,
      subject_id integer REFERENCES course_subjects(subject_id) ON DELETE SET NULL,
      duty text NOT NULL DEFAULT 'Instructor',
      starts_on date NOT NULL,
      ends_on date,
      created_at timestamptz NOT NULL DEFAULT now()
    )
  `);
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS instructor_timetable_slots (
      id serial PRIMARY KEY,
      instructor_id integer NOT NULL REFERENCES instructor_profiles(id) ON DELETE CASCADE,
      assignment_id integer REFERENCES instructor_course_assignments(id) ON DELETE SET NULL,
      course_id integer REFERENCES courses(course_id) ON DELETE SET NULL,
      subject_name text NOT NULL,
      session_date date NOT NULL,
      starts_at time NOT NULL,
      ends_at time NOT NULL,
      venue text NOT NULL DEFAULT '',
      created_at timestamptz NOT NULL DEFAULT now()
    )
  `);
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS instructor_availability_periods (
      id serial PRIMARY KEY,
      instructor_id integer NOT NULL REFERENCES instructor_profiles(id) ON DELETE CASCADE,
      status text NOT NULL,
      starts_on date NOT NULL,
      ends_on date NOT NULL,
      note text NOT NULL DEFAULT '',
      created_at timestamptz NOT NULL DEFAULT now()
    )
  `);
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS instructor_performance_reviews (
      id serial PRIMARY KEY,
      instructor_id integer NOT NULL REFERENCES instructor_profiles(id) ON DELETE CASCADE,
      period_label text NOT NULL,
      score numeric(5, 2) NOT NULL,
      remarks text NOT NULL DEFAULT '',
      recorded_by integer REFERENCES users(id) ON DELETE SET NULL,
      created_at timestamptz NOT NULL DEFAULT now()
    )
  `);
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS instructor_module_seed (
      id integer PRIMARY KEY,
      seeded_at timestamptz NOT NULL DEFAULT now()
    )
  `);
}

async function seedNominalRollOnce() {
  const [marker] = await db.select().from(instructorModuleSeed).where(eq(instructorModuleSeed.id, 1)).limit(1);
  if (marker) return;

  for (let index = 0; index < NOMINAL_ROLL.length; index += 80) {
    const batch = NOMINAL_ROLL.slice(index, index + 80).map(toPersonnelInsert);
    await db.insert(schoolPersonnel).values(batch).onConflictDoNothing();
  }

  const personnel = await db
    .select({
      id: schoolPersonnel.id,
      armyNumber: schoolPersonnel.armyNumber,
      appointment: schoolPersonnel.appointment,
      education: schoolPersonnel.education,
      computerNumber: schoolPersonnel.computerNumber,
    })
    .from(schoolPersonnel);
  const linked = new Set(
    (await db.select({ personnelId: instructorProfiles.personnelId }).from(instructorProfiles)).map(
      (row) => row.personnelId,
    ),
  );
  const instructors = personnel.filter(
    (person) =>
      !linked.has(person.id) &&
      person.computerNumber.trim() !== "" &&
      isInstructorAppointment(person.appointment),
  );
  for (let index = 0; index < instructors.length; index += 80) {
    await db
      .insert(instructorProfiles)
      .values(instructors.slice(index, index + 80).map((person) => ({ personnelId: person.id })))
      .onConflictDoNothing();
  }

  const profiles = await db
    .select({
      id: instructorProfiles.id,
      education: schoolPersonnel.education,
    })
    .from(instructorProfiles)
    .innerJoin(schoolPersonnel, eq(instructorProfiles.personnelId, schoolPersonnel.id));
  const qualified = new Set(
    (await db.select({ instructorId: instructorQualifications.instructorId }).from(instructorQualifications)).map(
      (row) => row.instructorId,
    ),
  );
  const qualifications = profiles
    .filter((profile) => profile.education.trim() && !qualified.has(profile.id))
    .map((profile) => ({
      instructorId: profile.id,
      title: profile.education.trim(),
      notes: "ELIMU column on the December 2026 nominal roll.",
    }));
  for (let index = 0; index < qualifications.length; index += 80) {
    await db.insert(instructorQualifications).values(qualifications.slice(index, index + 80));
  }

  await db.insert(instructorModuleSeed).values({ id: 1 }).onConflictDoNothing();
}

function toPersonnelInsert(person: NominalPerson) {
  const prepared = preparePerson(person);
  return {
    sno: prepared.sno,
    armyNumber: prepared.ano,
    rank: prepared.rank,
    firstName: prepared.firstName,
    middleName: prepared.middleName,
    surname: prepared.surname,
    appointment: prepared.appointment,
    computerNumber: prepared.computerNumber,
    trade: prepared.trade,
    education: prepared.education,
    maritalStatus: prepared.maritalStatus,
    unit: prepared.unit,
    remarks: prepared.remarks,
  };
}

async function linkExistingStudents() {
  await db.execute(sql`
    UPDATE instructor_profiles AS profile
    SET student_army_number = student.army_number
    FROM school_personnel AS person
    JOIN students AS student
      ON upper(replace(student.army_number, ' ', '')) = upper(replace(person.army_number, ' ', ''))
    WHERE profile.personnel_id = person.id
      AND profile.student_army_number IS NULL
  `);
}

export async function loadInstructorRecords(): Promise<RegistryRow[]> {
  await ensureInstructorModule();
  const today = schoolToday();
  const [profiles, assignments, qualifications] = await Promise.all([
    db
      .select({
        id: instructorProfiles.id,
        personnelId: schoolPersonnel.id,
        armyNumber: schoolPersonnel.armyNumber,
        computerNumber: schoolPersonnel.computerNumber,
        rank: schoolPersonnel.rank,
        firstName: schoolPersonnel.firstName,
        middleName: schoolPersonnel.middleName,
        surname: schoolPersonnel.surname,
        appointment: schoolPersonnel.appointment,
        trade: schoolPersonnel.trade,
        education: schoolPersonnel.education,
        unit: schoolPersonnel.unit,
        isActive: instructorProfiles.isActive,
        availability: instructorProfiles.availability,
      })
      .from(instructorProfiles)
      .innerJoin(schoolPersonnel, eq(instructorProfiles.personnelId, schoolPersonnel.id)),
    db
      .select({
        instructorId: instructorCourseAssignments.instructorId,
        startsOn: instructorCourseAssignments.startsOn,
        endsOn: instructorCourseAssignments.endsOn,
      })
      .from(instructorCourseAssignments),
    db
      .select({
        instructorId: instructorQualifications.instructorId,
        title: instructorQualifications.title,
        id: instructorQualifications.id,
      })
      .from(instructorQualifications)
      .orderBy(asc(instructorQualifications.id)),
  ]);

  const teaching = new Set(
    assignments
      .filter((row) => row.startsOn <= today && (row.endsOn == null || row.endsOn >= today))
      .map((row) => row.instructorId),
  );
  const latestQualification = new Map<number, string>();
  for (const row of qualifications) latestQualification.set(row.instructorId, row.title);

  return profiles.map((row) => ({
    id: row.id,
    personnelId: row.personnelId,
    armyNumber: row.armyNumber,
    computerNumber: row.computerNumber,
    rank: row.rank,
    name: fullName(row),
    appointment: row.appointment,
    trade: row.trade,
    education: row.education,
    qualification: latestQualification.get(row.id) || row.education,
    unit: row.unit,
    isActive: row.isActive,
    availability: row.availability === "on_leave" ? "on_leave" : "available",
    teaching: teaching.has(row.id),
  }));
}

export async function listUpcomingLessons() {
  await ensureInstructorModule();
  const today = schoolToday();
  return db
    .select({
      id: instructorTimetableSlots.id,
      sessionDate: instructorTimetableSlots.sessionDate,
      startsAt: instructorTimetableSlots.startsAt,
      endsAt: instructorTimetableSlots.endsAt,
      subjectName: instructorTimetableSlots.subjectName,
      venue: instructorTimetableSlots.venue,
      courseCode: courses.courseCode,
      instructor: sql<string>`trim(concat_ws(' ', ${schoolPersonnel.rank}, ${schoolPersonnel.firstName}, ${schoolPersonnel.surname}))`,
    })
    .from(instructorTimetableSlots)
    .innerJoin(instructorProfiles, eq(instructorTimetableSlots.instructorId, instructorProfiles.id))
    .innerJoin(schoolPersonnel, eq(instructorProfiles.personnelId, schoolPersonnel.id))
    .leftJoin(courses, eq(instructorTimetableSlots.courseId, courses.courseId))
    .where(gte(instructorTimetableSlots.sessionDate, today))
    .orderBy(asc(instructorTimetableSlots.sessionDate), asc(instructorTimetableSlots.startsAt))
    .limit(6);
}

export async function listPersonnelChoices() {
  await ensureInstructorModule();
  const [people, linked] = await Promise.all([
    db
      .select({
        id: schoolPersonnel.id,
        armyNumber: schoolPersonnel.armyNumber,
        rank: schoolPersonnel.rank,
        firstName: schoolPersonnel.firstName,
        middleName: schoolPersonnel.middleName,
        surname: schoolPersonnel.surname,
        appointment: schoolPersonnel.appointment,
      })
      .from(schoolPersonnel)
      .orderBy(asc(schoolPersonnel.surname), asc(schoolPersonnel.firstName)),
    db.select({ personnelId: instructorProfiles.personnelId }).from(instructorProfiles),
  ]);
  const taken = new Set(linked.map((row) => row.personnelId));
  return people
    .filter((person) => !taken.has(person.id))
    .map((person) => ({
      id: person.id,
      label: `${person.rank} ${fullName(person)} · ${person.armyNumber}`,
      appointment: person.appointment,
    }));
}

export async function listCourseOptions() {
  await ensureInstructorModule();
  const [courseRows, intakeRows, subjectRows] = await Promise.all([
    db
      .select({
        courseId: courses.courseId,
        courseCode: courses.courseCode,
        courseName: courses.courseName,
      })
      .from(courses)
      .orderBy(asc(courses.courseCode)),
    db
      .select({
        intakeId: courseIntakes.intakeId,
        courseId: courseIntakes.courseId,
        intakeNumber: courseIntakes.intakeNumber,
      })
      .from(courseIntakes)
      .orderBy(asc(courseIntakes.intakeNumber)),
    db
      .select({
        subjectId: courseSubjects.subjectId,
        courseId: courseSubjects.courseId,
        subjectName: courseSubjects.subjectName,
      })
      .from(courseSubjects)
      .orderBy(asc(courseSubjects.subjectName)),
  ]);
  return { courses: courseRows, intakes: intakeRows, subjects: subjectRows };
}

export type InstructorDetail = {
  profile: RegistryRow & {
    sno: string;
    firstName: string;
    middleName: string;
    surname: string;
    maritalStatus: string;
    remarks: string;
    studentArmyNumber: string | null;
  };
  qualifications: {
    id: number;
    title: string;
    institution: string;
    yearCompleted: string;
    notes: string;
  }[];
  assignments: {
    id: number;
    courseCode: string;
    courseName: string;
    intakeNumber: string | null;
    subjectName: string | null;
    duty: string;
    startsOn: string;
    endsOn: string | null;
  }[];
  slots: {
    id: number;
    sessionDate: string;
    startsAt: string;
    endsAt: string;
    subjectName: string;
    venue: string;
    courseCode: string | null;
  }[];
  periods: {
    id: number;
    status: string;
    startsOn: string;
    endsOn: string;
    note: string;
  }[];
  reviews: {
    id: number;
    periodLabel: string;
    score: string;
    remarks: string;
    createdAt: Date;
  }[];
  workload: { assignments: number; lessons: number; hours: number };
};

export async function getInstructorDetail(id: number): Promise<InstructorDetail | null> {
  await ensureInstructorModule();
  const [profile] = await db
    .select()
    .from(instructorProfiles)
    .innerJoin(schoolPersonnel, eq(instructorProfiles.personnelId, schoolPersonnel.id))
    .where(eq(instructorProfiles.id, id))
    .limit(1);
  if (!profile) return null;

  const [qualifications, assignments, slots, periods, reviews, teaching] = await Promise.all([
    db
      .select()
      .from(instructorQualifications)
      .where(eq(instructorQualifications.instructorId, id))
      .orderBy(asc(instructorQualifications.id)),
    db
      .select({
        id: instructorCourseAssignments.id,
        courseCode: courses.courseCode,
        courseName: courses.courseName,
        intakeNumber: courseIntakes.intakeNumber,
        subjectName: courseSubjects.subjectName,
        duty: instructorCourseAssignments.duty,
        startsOn: instructorCourseAssignments.startsOn,
        endsOn: instructorCourseAssignments.endsOn,
      })
      .from(instructorCourseAssignments)
      .innerJoin(courses, eq(instructorCourseAssignments.courseId, courses.courseId))
      .leftJoin(courseIntakes, eq(instructorCourseAssignments.intakeId, courseIntakes.intakeId))
      .leftJoin(courseSubjects, eq(instructorCourseAssignments.subjectId, courseSubjects.subjectId))
      .where(eq(instructorCourseAssignments.instructorId, id))
      .orderBy(asc(instructorCourseAssignments.startsOn)),
    db
      .select({
        id: instructorTimetableSlots.id,
        sessionDate: instructorTimetableSlots.sessionDate,
        startsAt: instructorTimetableSlots.startsAt,
        endsAt: instructorTimetableSlots.endsAt,
        subjectName: instructorTimetableSlots.subjectName,
        venue: instructorTimetableSlots.venue,
        courseCode: courses.courseCode,
      })
      .from(instructorTimetableSlots)
      .leftJoin(courses, eq(instructorTimetableSlots.courseId, courses.courseId))
      .where(eq(instructorTimetableSlots.instructorId, id))
      .orderBy(asc(instructorTimetableSlots.sessionDate), asc(instructorTimetableSlots.startsAt)),
    db
      .select()
      .from(instructorAvailabilityPeriods)
      .where(eq(instructorAvailabilityPeriods.instructorId, id))
      .orderBy(asc(instructorAvailabilityPeriods.startsOn)),
    db
      .select()
      .from(instructorPerformanceReviews)
      .where(eq(instructorPerformanceReviews.instructorId, id))
      .orderBy(asc(instructorPerformanceReviews.createdAt)),
    currentTeachingIds([id]),
  ]);

  const person = profile.school_personnel;
  const instructor = profile.instructor_profiles;
  const minutes = slots.reduce((sum, slot) => sum + minutesBetween(slot.startsAt, slot.endsAt), 0);
  const row: InstructorDetail["profile"] = {
    id: instructor.id,
    personnelId: person.id,
    armyNumber: person.armyNumber,
    computerNumber: person.computerNumber,
    rank: person.rank,
    name: fullName(person),
    appointment: person.appointment,
    trade: person.trade,
    education: person.education,
    qualification: qualifications.at(-1)?.title || person.education,
    unit: person.unit,
    isActive: instructor.isActive,
    availability: instructor.availability === "on_leave" ? "on_leave" : "available",
    teaching: teaching.has(id),
    sno: person.sno,
    firstName: person.firstName,
    middleName: person.middleName,
    surname: person.surname,
    maritalStatus: person.maritalStatus,
    remarks: person.remarks,
    studentArmyNumber: instructor.studentArmyNumber,
  };

  return {
    profile: row,
    qualifications: qualifications.map((item) => ({
      id: item.id,
      title: item.title,
      institution: item.institution,
      yearCompleted: item.yearCompleted,
      notes: item.notes,
    })),
    assignments,
    slots,
    periods: periods.map((item) => ({
      id: item.id,
      status: item.status,
      startsOn: item.startsOn,
      endsOn: item.endsOn,
      note: item.note,
    })),
    reviews: reviews.map((item) => ({
      id: item.id,
      periodLabel: item.periodLabel,
      score: item.score,
      remarks: item.remarks,
      createdAt: item.createdAt,
    })),
    workload: {
      assignments: assignments.length,
      lessons: slots.length,
      hours: workloadHours(minutes),
    },
  };
}

async function currentTeachingIds(only?: number[]) {
  const today = schoolToday();
  const rows = await db
    .select({
      instructorId: instructorCourseAssignments.instructorId,
      startsOn: instructorCourseAssignments.startsOn,
      endsOn: instructorCourseAssignments.endsOn,
    })
    .from(instructorCourseAssignments);
  return new Set(
    rows
      .filter((row) => (only ? only.includes(row.instructorId) : true))
      .filter((row) => row.startsOn <= today && (row.endsOn == null || row.endsOn >= today))
      .map((row) => row.instructorId),
  );
}

async function armyKeys(): Promise<Map<string, { id: number; armyNumber: string }>> {
  const rows = await db
    .select({ id: schoolPersonnel.id, armyNumber: schoolPersonnel.armyNumber })
    .from(schoolPersonnel);
  return new Map(rows.map((row) => [anoKey(row.armyNumber), row]));
}

async function studentMatch(armyNumber: string): Promise<string | null> {
  const key = anoKey(armyNumber);
  const rows = await db.select({ armyNumber: students.armyNumber }).from(students);
  return rows.find((row) => anoKey(row.armyNumber) === key)?.armyNumber ?? null;
}

export async function createInstructorFromPerson(person: NominalPerson) {
  await ensureInstructorModule();
  const prepared = preparePerson(person);
  const keys = await armyKeys();
  const message = validatePerson(prepared, new Set(keys.keys()));
  const existing = keys.get(anoKey(prepared.ano));
  if (!existing && message) return { success: false as const, error: message };
  if (existing) {
    const [profile] = await db
      .select({ id: instructorProfiles.id })
      .from(instructorProfiles)
      .where(eq(instructorProfiles.personnelId, existing.id))
      .limit(1);
    if (profile) return { success: false as const, error: "This army number already has an instructor profile." };
    if (!prepared.computerNumber) return { success: false as const, error: "C/NO is required." };
    await db
      .update(schoolPersonnel)
      .set({ ...toPersonnelInsert(prepared), updatedAt: new Date() })
      .where(eq(schoolPersonnel.id, existing.id));
    const [created] = await db
      .insert(instructorProfiles)
      .values({
        personnelId: existing.id,
        studentArmyNumber: await studentMatch(prepared.ano),
      })
      .returning({ id: instructorProfiles.id });
    if (prepared.education) {
      await db.insert(instructorQualifications).values({
        instructorId: created.id,
        title: prepared.education,
      });
    }
    return { success: true as const, id: created.id };
  }

  const [personnel] = await db.insert(schoolPersonnel).values(toPersonnelInsert(prepared)).returning({ id: schoolPersonnel.id });
  const [created] = await db
    .insert(instructorProfiles)
    .values({
      personnelId: personnel.id,
      studentArmyNumber: await studentMatch(prepared.ano),
    })
    .returning({ id: instructorProfiles.id });
  if (prepared.education) {
    await db.insert(instructorQualifications).values({
      instructorId: created.id,
      title: prepared.education,
    });
  }
  return { success: true as const, id: created.id };
}

export async function linkExistingPersonnel(personnelId: number) {
  await ensureInstructorModule();
  const [person] = await db.select().from(schoolPersonnel).where(eq(schoolPersonnel.id, personnelId)).limit(1);
  if (!person) return { success: false as const, error: "Personnel record not found." };
  if (!person.computerNumber.trim()) return { success: false as const, error: "C/NO is required." };
  const [existing] = await db
    .select({ id: instructorProfiles.id })
    .from(instructorProfiles)
    .where(eq(instructorProfiles.personnelId, personnelId))
    .limit(1);
  if (existing) return { success: false as const, error: "This person already has an instructor profile." };
  const [created] = await db
    .insert(instructorProfiles)
    .values({
      personnelId,
      studentArmyNumber: await studentMatch(person.armyNumber),
    })
    .returning({ id: instructorProfiles.id });
  if (person.education.trim()) {
    await db.insert(instructorQualifications).values({
      instructorId: created.id,
      title: person.education.trim(),
      notes: "Copied from the personnel education field.",
    });
  }
  return { success: true as const, id: created.id };
}

export async function updateInstructor(id: number, person: NominalPerson, availability: Availability) {
  await ensureInstructorModule();
  const detail = await getInstructorDetail(id);
  if (!detail) return { success: false as const, error: "Instructor not found." };
  const prepared = preparePerson(person);
  const keys = await armyKeys();
  keys.delete(anoKey(detail.profile.armyNumber));
  const message = validatePerson(prepared, new Set(keys.keys()));
  if (message) return { success: false as const, error: message };
  await db
    .update(schoolPersonnel)
    .set({ ...toPersonnelInsert(prepared), updatedAt: new Date() })
    .where(eq(schoolPersonnel.id, detail.profile.personnelId));
  await db
    .update(instructorProfiles)
    .set({
      availability,
      studentArmyNumber: await studentMatch(prepared.ano),
      updatedAt: new Date(),
    })
    .where(eq(instructorProfiles.id, id));
  return { success: true as const };
}

export async function setInstructorActive(id: number, isActive: boolean) {
  await ensureInstructorModule();
  await db
    .update(instructorProfiles)
    .set({ isActive, updatedAt: new Date() })
    .where(eq(instructorProfiles.id, id));
}

export async function addQualification(
  instructorId: number,
  input: { title: string; institution: string; yearCompleted: string; notes: string },
) {
  await ensureInstructorModule();
  if (!input.title.trim()) return { success: false as const, error: "Qualification title is required." };
  await db.insert(instructorQualifications).values({
    instructorId,
    title: input.title.trim(),
    institution: input.institution.trim(),
    yearCompleted: input.yearCompleted.trim(),
    notes: input.notes.trim(),
  });
  return { success: true as const };
}

export async function removeQualification(id: number) {
  await ensureInstructorModule();
  await db.delete(instructorQualifications).where(eq(instructorQualifications.id, id));
}

export async function addAssignment(
  instructorId: number,
  input: { courseId: number; intakeId: number | null; subjectId: number | null; duty: string; startsOn: string; endsOn: string | null },
) {
  await ensureInstructorModule();
  if (!input.courseId || !input.startsOn) return { success: false as const, error: "Course and start date are required." };
  if (input.endsOn && input.endsOn < input.startsOn) {
    return { success: false as const, error: "The end date must be on or after the start date." };
  }
  const [course] = await db.select({ courseId: courses.courseId }).from(courses).where(eq(courses.courseId, input.courseId)).limit(1);
  if (!course) return { success: false as const, error: "Course not found." };
  await db.insert(instructorCourseAssignments).values({
    instructorId,
    courseId: input.courseId,
    intakeId: input.intakeId,
    subjectId: input.subjectId,
    duty: input.duty.trim() || "Instructor",
    startsOn: input.startsOn,
    endsOn: input.endsOn,
  });
  return { success: true as const };
}

export async function removeAssignment(id: number) {
  await ensureInstructorModule();
  await db.delete(instructorCourseAssignments).where(eq(instructorCourseAssignments.id, id));
}

export async function addTimetableSlot(
  instructorId: number,
  input: { courseId: number | null; subjectName: string; sessionDate: string; startsAt: string; endsAt: string; venue: string },
) {
  await ensureInstructorModule();
  if (!input.subjectName.trim()) return { success: false as const, error: "Subject is required." };
  const own = await db
    .select({
      sessionDate: instructorTimetableSlots.sessionDate,
      startsAt: instructorTimetableSlots.startsAt,
      endsAt: instructorTimetableSlots.endsAt,
    })
    .from(instructorTimetableSlots)
    .where(eq(instructorTimetableSlots.instructorId, instructorId));
  const venueSlots = input.venue.trim()
    ? await db
        .select({
          sessionDate: instructorTimetableSlots.sessionDate,
          startsAt: instructorTimetableSlots.startsAt,
          endsAt: instructorTimetableSlots.endsAt,
          venue: instructorTimetableSlots.venue,
        })
        .from(instructorTimetableSlots)
        .where(eq(instructorTimetableSlots.sessionDate, input.sessionDate))
    : [];
  const conflict = slotConflict(own, venueSlots, input);
  if (conflict) return { success: false as const, error: conflict };
  await db.insert(instructorTimetableSlots).values({
    instructorId,
    courseId: input.courseId,
    subjectName: input.subjectName.trim(),
    sessionDate: input.sessionDate,
    startsAt: input.startsAt,
    endsAt: input.endsAt,
    venue: input.venue.trim(),
  });
  return { success: true as const };
}

export async function removeTimetableSlot(id: number) {
  await ensureInstructorModule();
  await db.delete(instructorTimetableSlots).where(eq(instructorTimetableSlots.id, id));
}

export async function addAvailabilityPeriod(
  instructorId: number,
  input: { status: Availability; startsOn: string; endsOn: string; note: string },
) {
  await ensureInstructorModule();
  if (!input.startsOn || !input.endsOn) return { success: false as const, error: "Start and end dates are required." };
  if (input.endsOn < input.startsOn) return { success: false as const, error: "The end date must be on or after the start date." };
  await db.insert(instructorAvailabilityPeriods).values({
    instructorId,
    status: input.status,
    startsOn: input.startsOn,
    endsOn: input.endsOn,
    note: input.note.trim(),
  });
  const today = schoolToday();
  if (input.startsOn <= today && input.endsOn >= today) {
    await db
      .update(instructorProfiles)
      .set({ availability: input.status, updatedAt: new Date() })
      .where(eq(instructorProfiles.id, instructorId));
  }
  return { success: true as const };
}

export async function removeAvailabilityPeriod(id: number) {
  await ensureInstructorModule();
  await db.delete(instructorAvailabilityPeriods).where(eq(instructorAvailabilityPeriods.id, id));
}

export async function addPerformanceReview(
  instructorId: number,
  input: { periodLabel: string; score: string; remarks: string; recordedBy: number | null },
) {
  await ensureInstructorModule();
  const score = Number(input.score);
  if (!input.periodLabel.trim()) return { success: false as const, error: "Period is required." };
  if (!Number.isFinite(score) || score < 0 || score > 100) {
    return { success: false as const, error: "Score must be between 0 and 100." };
  }
  await db.insert(instructorPerformanceReviews).values({
    instructorId,
    periodLabel: input.periodLabel.trim(),
    score: score.toFixed(2),
    remarks: input.remarks.trim(),
    recordedBy: input.recordedBy,
  });
  return { success: true as const };
}

export async function removePerformanceReview(id: number) {
  await ensureInstructorModule();
  await db.delete(instructorPerformanceReviews).where(eq(instructorPerformanceReviews.id, id));
}

export async function previewImport(people: NominalPerson[], skipped: number) {
  await ensureInstructorModule();
  const preview = previewPeople(people, new Set((await armyKeys()).keys()));
  preview.skipped = skipped;
  return preview;
}

export async function commitImport(people: NominalPerson[]) {
  await ensureInstructorModule();
  const existing = await armyKeys();
  const seen = new Set<string>();
  let addedPersonnel = 0;
  let addedInstructors = 0;
  let skippedDuplicates = 0;
  let skippedMissingComputerNumber = 0;
  for (const raw of people) {
    const person = preparePerson(raw);
    const key = anoKey(person.ano);
    if (!person.computerNumber) {
      skippedMissingComputerNumber += 1;
      continue;
    }
    if (!person.ano || !person.firstName || !person.surname || !person.rank) continue;
    if (existing.has(key) || seen.has(key)) {
      skippedDuplicates += 1;
      continue;
    }
    seen.add(key);
    const [personnel] = await db
      .insert(schoolPersonnel)
      .values(toPersonnelInsert(person))
      .returning({ id: schoolPersonnel.id });
    addedPersonnel += 1;
    if (isInstructorAppointment(person.appointment)) {
      const [created] = await db
        .insert(instructorProfiles)
        .values({
          personnelId: personnel.id,
          studentArmyNumber: await studentMatch(person.ano),
        })
        .returning({ id: instructorProfiles.id });
      addedInstructors += 1;
      if (person.education) {
        await db.insert(instructorQualifications).values({
          instructorId: created.id,
          title: person.education,
          notes: "ELIMU column from the imported workbook.",
        });
      }
    }
  }
  return { addedPersonnel, addedInstructors, skippedDuplicates, skippedMissingComputerNumber };
}

export async function nextPersonnelSno() {
  await ensureInstructorModule();
  const rows = await db.select({ sno: schoolPersonnel.sno }).from(schoolPersonnel);
  const max = rows.reduce((highest, row) => Math.max(highest, Number(row.sno) || 0), 0);
  return String(max + 1);
}

export async function reportRows() {
  const rows = await loadInstructorRecords();
  return rows.map((row) => ({
    "Army number": row.armyNumber,
    "C/NO": row.computerNumber,
    Rank: row.rank,
    Name: row.name,
    Appointment: row.appointment,
    Trade: row.trade,
    Qualification: row.qualification,
    Unit: row.unit,
    Status: row.isActive ? (row.availability === "on_leave" ? "On leave" : row.teaching ? "Teaching" : "Available") : "Inactive",
  }));
}
