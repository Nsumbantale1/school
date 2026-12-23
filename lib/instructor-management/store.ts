import { and, asc, desc, eq, gte, isNull, or, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  courseIntakes,
  courseSubjects,
  courses,
  enrollments,
  instructorAppointmentTitles,
  instructorAppointments,
  instructorAuditEvents,
  instructorStatusHistory,
  instructorAvailabilityPeriods,
  instructorCategories,
  instructorCourseAssignments,
  instructorModuleSeed,
  instructorPerformanceReviews,
  instructorProfiles,
  instructorQualifications,
  instructorSpecializationLinks,
  instructorSpecializations,
  instructorTimetableSlots,
  schoolPersonnel,
  students,
} from "@/lib/db/schema";
import type { SessionUser } from "@/lib/auth";
import { NOMINAL_ROLL } from "./nominal-roll";
import { removeInstructorPhotoFile, saveInstructorPhoto } from "./photo";
import { ensureSimdsSchema } from "./simds-schema";
import {
  anoKey,
  filterPersonnel,
  filterRegistry,
  fullName,
  isInstructorAppointment,
  isInstructorStatus,
  minutesBetween,
  preparePerson,
  previewPeople,
  slotConflict,
  STATUS_LABEL,
  statusIsServing,
  validatePerson,
  workloadHours,
  type Availability,
  type InstructorStatus,
  type NominalPerson,
  type PersonnelRow,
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
      await ensureSimdsSchema();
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
        status: instructorProfiles.status,
        photoPath: instructorProfiles.photoPath,
        categoryId: instructorProfiles.categoryId,
        createdAt: instructorProfiles.createdAt,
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
  const [categories, links] = await Promise.all([
    db.select({ id: instructorCategories.id, name: instructorCategories.name }).from(instructorCategories),
    db
      .select({
        instructorId: instructorSpecializationLinks.instructorId,
        name: instructorSpecializations.name,
      })
      .from(instructorSpecializationLinks)
      .innerJoin(
        instructorSpecializations,
        eq(instructorSpecializationLinks.specializationId, instructorSpecializations.id),
      ),
  ]);
  const categoryName = new Map(categories.map((row) => [row.id, row.name]));
  const specializationNames = new Map<number, string[]>();
  for (const row of links) {
    const list = specializationNames.get(row.instructorId) ?? [];
    list.push(row.name);
    specializationNames.set(row.instructorId, list);
  }

  return profiles.map((row) => {
    const status = isInstructorStatus(row.status) ? row.status : "active";
    return {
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
      isActive: statusIsServing(status),
      availability: row.availability === "on_leave" ? "on_leave" as const : "available" as const,
      teaching: teaching.has(row.id),
      status,
      photoPath: row.photoPath,
      category: row.categoryId ? categoryName.get(row.categoryId) ?? "" : "",
      specializations: (specializationNames.get(row.id) ?? []).sort().join(", "),
      dateAdded: row.createdAt.toISOString().slice(0, 10),
    };
  });
}

export async function loadOtherPersonnel(): Promise<PersonnelRow[]> {
  await ensureInstructorModule();
  const rows = await db
    .select({
      id: schoolPersonnel.id,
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
      remarks: schoolPersonnel.remarks,
    })
    .from(schoolPersonnel)
    .leftJoin(instructorProfiles, eq(instructorProfiles.personnelId, schoolPersonnel.id))
    .where(isNull(instructorProfiles.id))
    .orderBy(asc(schoolPersonnel.rank), asc(schoolPersonnel.surname), asc(schoolPersonnel.firstName));

  return rows.map((row) => ({
    id: row.id,
    armyNumber: row.armyNumber,
    computerNumber: row.computerNumber,
    rank: row.rank,
    name: fullName(row),
    appointment: row.appointment,
    trade: row.trade,
    education: row.education,
    unit: row.unit,
    remarks: row.remarks,
  }));
}

export async function getPersonnelDetail(personnelId: number) {
  await ensureInstructorModule();
  const [person] = await db.select().from(schoolPersonnel).where(eq(schoolPersonnel.id, personnelId)).limit(1);
  if (!person) return null;
  const [profile] = await db
    .select({ id: instructorProfiles.id })
    .from(instructorProfiles)
    .where(eq(instructorProfiles.personnelId, personnelId))
    .limit(1);
  return {
    id: person.id,
    sno: person.sno,
    armyNumber: person.armyNumber,
    computerNumber: person.computerNumber,
    rank: person.rank,
    firstName: person.firstName,
    middleName: person.middleName,
    surname: person.surname,
    name: fullName(person),
    appointment: person.appointment,
    trade: person.trade,
    education: person.education,
    maritalStatus: person.maritalStatus,
    unit: person.unit,
    remarks: person.remarks,
    instructorId: profile?.id ?? null,
  };
}

export async function searchSchoolPeople(q: string) {
  const query = q.trim();
  const [instructors, others] = await Promise.all([loadInstructorRecords(), loadOtherPersonnel()]);
  if (!query) return { instructors: [] as RegistryRow[], others: [] as PersonnelRow[], instructorTotal: 0, otherTotal: 0 };
  const instructorHits = filterRegistry(instructors, { q: query, page: 1, pageSize: 20 });
  const otherHits = filterPersonnel(others, { q: query, page: 1, pageSize: 20 });
  return {
    instructors: instructorHits.rows,
    others: otherHits.rows,
    instructorTotal: instructorHits.total,
    otherTotal: otherHits.total,
  };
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
    qualificationType: string;
    specialization: string;
    verificationStatus: string;
  }[];
  statusHistory: {
    id: number;
    previousStatus: string;
    newStatus: string;
    effectiveDate: string;
    reason: string;
    destinationUnit: string;
    remarks: string;
    changedByName: string;
    createdAt: Date;
  }[];
  appointments: {
    id: number;
    title: string;
    category: string;
    effectiveDate: string;
    endDate: string | null;
    status: string;
    remarks: string;
  }[];
  designation: string;
  dateAppointed: string | null;
  instructorRemarks: string;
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
  attendedCourses: {
    enrollmentId: number;
    courseCode: string;
    courseName: string;
    intakeNumber: string;
    year: number;
    startDate: string;
    endDate: string | null;
    place: string;
    status: string;
  }[];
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

  const personArmy = profile.school_personnel.armyNumber;
  const studentArmy = profile.instructor_profiles.studentArmyNumber;
  const [qualifications, assignments, slots, periods, reviews, teaching, statusHistory, appointments, attendedCourses] = await Promise.all([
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
    db
      .select()
      .from(instructorStatusHistory)
      .where(eq(instructorStatusHistory.instructorId, id))
      .orderBy(desc(instructorStatusHistory.createdAt)),
    db
      .select({
        id: instructorAppointments.id,
        title: instructorAppointments.title,
        category: instructorCategories.name,
        effectiveDate: instructorAppointments.effectiveDate,
        endDate: instructorAppointments.endDate,
        status: instructorAppointments.status,
        remarks: instructorAppointments.remarks,
      })
      .from(instructorAppointments)
      .leftJoin(instructorCategories, eq(instructorAppointments.categoryId, instructorCategories.id))
      .where(eq(instructorAppointments.instructorId, id))
      .orderBy(desc(instructorAppointments.effectiveDate), desc(instructorAppointments.id)),
    loadAttendedCourses(personArmy, studentArmy),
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
    isActive: statusIsServing(isInstructorStatus(instructor.status) ? instructor.status : "active"),
    availability: instructor.availability === "on_leave" ? "on_leave" : "available",
    teaching: teaching.has(id),
    status: isInstructorStatus(instructor.status) ? instructor.status : "active",
    photoPath: instructor.photoPath,
    category: "",
    specializations: "",
    dateAdded: instructor.createdAt.toISOString().slice(0, 10),
    sno: person.sno,
    firstName: person.firstName,
    middleName: person.middleName,
    surname: person.surname,
    maritalStatus: person.maritalStatus,
    remarks: person.remarks,
    studentArmyNumber: instructor.studentArmyNumber,
  };
  const [categoryRows, specializationRows] = await Promise.all([
    instructor.categoryId
      ? db.select({ name: instructorCategories.name }).from(instructorCategories).where(eq(instructorCategories.id, instructor.categoryId)).limit(1)
      : Promise.resolve([]),
    listInstructorSpecializations(id),
  ]);
  row.category = categoryRows[0]?.name ?? "";
  row.specializations = specializationRows.map((item) => item.name).join(", ");

  return {
    profile: row,
    qualifications: qualifications.map((item) => ({
      id: item.id,
      title: item.title,
      institution: item.institution,
      yearCompleted: item.yearCompleted,
      notes: item.notes,
      qualificationType: item.qualificationType,
      specialization: item.specialization,
      verificationStatus: item.verificationStatus,
    })),
    statusHistory: statusHistory.map((item) => ({
      id: item.id,
      previousStatus: item.previousStatus,
      newStatus: item.newStatus,
      effectiveDate: item.effectiveDate,
      reason: item.reason,
      destinationUnit: item.destinationUnit,
      remarks: item.remarks,
      changedByName: item.changedByName,
      createdAt: item.createdAt,
    })),
    appointments: appointments.map((item) => ({
      id: item.id,
      title: item.title,
      category: item.category ?? "",
      effectiveDate: item.effectiveDate,
      endDate: item.endDate,
      status: item.status,
      remarks: item.remarks,
    })),
    designation: instructor.designation,
    dateAppointed: instructor.dateAppointed,
    instructorRemarks: instructor.instructorRemarks,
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
    attendedCourses,
  };
}

export async function loadAttendedCourses(...armyNumbers: Array<string | null | undefined>) {
  await ensureInstructorModule();
  const keys = [...new Set(armyNumbers.filter((value): value is string => Boolean(value?.trim())).map((value) => anoKey(value)))];
  if (keys.length === 0) return [];
  const rows = await db
    .select({
      enrollmentId: enrollments.enrollmentId,
      courseCode: courses.courseCode,
      courseName: courses.courseName,
      intakeNumber: courseIntakes.intakeNumber,
      year: courseIntakes.year,
      startDate: courseIntakes.startDate,
      endDate: courseIntakes.endDate,
      place: enrollments.unitAtEnrollment,
      status: enrollments.status,
    })
    .from(enrollments)
    .innerJoin(courseIntakes, eq(enrollments.intakeId, courseIntakes.intakeId))
    .innerJoin(courses, eq(courseIntakes.courseId, courses.courseId))
    .where(or(...keys.map((key) => sql`upper(replace(${enrollments.studentArmyNumber}, ' ', '')) = ${key}`)))
    .orderBy(desc(courseIntakes.year), desc(courseIntakes.startDate));
  return rows.map((item) => ({
    enrollmentId: item.enrollmentId,
    courseCode: item.courseCode,
    courseName: item.courseName,
    intakeNumber: item.intakeNumber,
    year: item.year,
    startDate: item.startDate,
    endDate: item.endDate,
    place: item.place?.trim() || "School of Field Artillery",
    status: item.status,
  }));
}

export async function getPersonnelServiceRecord(personnelId: number) {
  const person = await getPersonnelDetail(personnelId);
  if (!person) return null;
  const attendedCourses = await loadAttendedCourses(person.armyNumber);
  if (!person.instructorId) {
    return {
      person,
      attendedCourses,
      appointments: [] as InstructorDetail["appointments"],
      assignments: [] as InstructorDetail["assignments"],
      slots: [] as InstructorDetail["slots"],
    };
  }
  const detail = await getInstructorDetail(person.instructorId);
  return {
    person,
    attendedCourses: detail?.attendedCourses ?? attendedCourses,
    appointments: detail?.appointments ?? [],
    assignments: detail?.assignments ?? [],
    slots: detail?.slots ?? [],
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
    const [person] = await db
      .select({ computerNumber: schoolPersonnel.computerNumber, education: schoolPersonnel.education })
      .from(schoolPersonnel)
      .where(eq(schoolPersonnel.id, existing.id))
      .limit(1);
    if (!person?.computerNumber.trim()) return { success: false as const, error: "C/NO is required." };
    const [created] = await db
      .insert(instructorProfiles)
      .values({
        personnelId: existing.id,
        studentArmyNumber: await studentMatch(prepared.ano),
        status: "active",
        isActive: true,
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

export async function updateInstructor(
  id: number,
  person: NominalPerson,
  _status: InstructorStatus,
  categoryId: number | null,
) {
  await ensureInstructorModule();
  const detail = await getInstructorDetail(id);
  if (!detail) return { success: false as const, error: "Instructor not found." };
  const prepared = preparePerson({ ...person, maritalStatus: detail.profile.maritalStatus });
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
      categoryId,
      studentArmyNumber: await studentMatch(prepared.ano),
      updatedAt: new Date(),
    })
    .where(eq(instructorProfiles.id, id));
  if (prepared.appointment && prepared.appointment !== detail.profile.appointment) {
    await recordAppointmentChange(id, prepared.appointment, categoryId, schoolToday(), "");
  } else if (prepared.appointment) {
    await rememberAppointmentTitle(prepared.appointment);
  }
  return { success: true as const };
}

export async function setInstructorStatus(id: number, status: InstructorStatus) {
  return changeInstructorStatus(id, {
    status,
    effectiveDate: schoolToday(),
    reason: "Status updated.",
    destinationUnit: "",
    remarks: "",
    confirmed: true,
    userId: null,
    userName: "System",
  });
}

export async function changeInstructorStatus(
  id: number,
  input: {
    status: InstructorStatus;
    effectiveDate: string;
    reason: string;
    destinationUnit: string;
    remarks: string;
    confirmed: boolean;
    userId: number | null;
    userName: string;
  },
) {
  await ensureInstructorModule();
  if (!isInstructorStatus(input.status)) return { success: false as const, error: "Choose one of the four instructor statuses." };
  if (!input.confirmed) return { success: false as const, error: "Confirm the status change before saving." };
  if (!input.effectiveDate) return { success: false as const, error: "Effective date is required." };
  if (!input.reason.trim()) return { success: false as const, error: "Reason is required." };
  if (input.status === "transferred" && !input.destinationUnit.trim()) {
    return { success: false as const, error: "Destination unit is required for a transfer." };
  }
  const [current] = await db
    .select({ status: instructorProfiles.status })
    .from(instructorProfiles)
    .where(eq(instructorProfiles.id, id))
    .limit(1);
  if (!current) return { success: false as const, error: "Instructor not found." };
  const previous = isInstructorStatus(current.status) ? current.status : "active";
  if (previous === input.status) return { success: false as const, error: "The instructor already has that status." };
  await db
    .update(instructorProfiles)
    .set({
      status: input.status,
      isActive: statusIsServing(input.status),
      availability: input.status === "temporarily_unavailable" ? "on_leave" : "available",
      updatedAt: new Date(),
    })
    .where(eq(instructorProfiles.id, id));
  await db.insert(instructorStatusHistory).values({
    instructorId: id,
    previousStatus: previous,
    newStatus: input.status,
    effectiveDate: input.effectiveDate,
    reason: input.reason.trim(),
    destinationUnit: input.destinationUnit.trim(),
    remarks: input.remarks.trim(),
    changedBy: input.userId,
    changedByName: input.userName,
  });
  return { success: true as const, previous };
}

/** Instructor profiles are kept. Transferred and retired records are never removed. */
export async function deleteInstructorProfile(id: number) {
  await ensureInstructorModule();
  const [current] = await db
    .select({ status: instructorProfiles.status })
    .from(instructorProfiles)
    .where(eq(instructorProfiles.id, id))
    .limit(1);
  if (!current) return { success: false as const, error: "Instructor not found." };
  if (current.status === "transferred" || current.status === "retired") {
    return { success: false as const, error: "Transferred and retired instructors are kept and cannot be deleted." };
  }
  return { success: false as const, error: "Instructor profiles are kept and are not deleted." };
}

export async function setInstructorActive(id: number, isActive: boolean) {
  await setInstructorStatus(id, isActive ? "active" : "retired");
}

export async function addQualification(
  instructorId: number,
  input: {
    title: string;
    institution: string;
    yearCompleted: string;
    notes: string;
    qualificationType?: string;
    specialization?: string;
    verificationStatus?: string;
  },
) {
  await ensureInstructorModule();
  if (!input.title.trim()) return { success: false as const, error: "Qualification title is required." };
  const verification = input.verificationStatus === "verified" || input.verificationStatus === "rejected"
    ? input.verificationStatus
    : "pending";
  await db.insert(instructorQualifications).values({
    instructorId,
    title: input.title.trim(),
    institution: input.institution.trim(),
    yearCompleted: input.yearCompleted.trim(),
    notes: input.notes.trim(),
    qualificationType: (input.qualificationType ?? "").trim(),
    specialization: (input.specialization ?? "").trim(),
    verificationStatus: verification,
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

export async function qualificationReportRows() {
  const rows = await listAllQualifications();
  return rows.map((row) => ({
    "Army number": row.armyNumber,
    Instructor: `${row.rank} ${fullName(row)}`,
    Qualification: row.title,
    Type: row.qualificationType,
    Institution: row.institution,
    Year: row.yearCompleted,
    Specialization: row.specialization,
    Verification: row.verificationStatus,
  }));
}

export async function appointmentReportRows() {
  const rows = await listAppointmentHistory();
  return rows.map((row) => ({
    "Army number": row.armyNumber,
    Instructor: `${row.rank} ${row.firstName} ${row.surname}`,
    Title: row.title,
    Category: row.category ?? "",
    Effective: row.effectiveDate,
    End: row.endDate ?? "",
    Status: row.status,
    Remarks: row.remarks,
  }));
}

export async function reportRows(status?: InstructorStatus) {
  const rows = await loadInstructorRecords();
  return rows.filter((row) => !status || row.status === status).map((row) => ({
    "Army number": row.armyNumber,
    "C/NO": row.computerNumber,
    Rank: row.rank,
    Name: row.name,
    Appointment: row.appointment,
    Trade: row.trade,
    Qualification: row.qualification,
    Unit: row.unit,
    Status: STATUS_LABEL[row.status],
    Category: row.category,
    Specializations: row.specializations,
  }));
}

export async function instructorStatusCounts() {
  await ensureInstructorModule();
  const rows = await db
    .select({
      status: instructorProfiles.status,
      count: sql<number>`count(*)::int`,
    })
    .from(instructorProfiles)
    .groupBy(instructorProfiles.status);
  const counts = {
    total: 0,
    active: 0,
    temporarilyUnavailable: 0,
    transferred: 0,
    retired: 0,
  };
  for (const row of rows) {
    const count = Number(row.count) || 0;
    counts.total += count;
    if (row.status === "active") counts.active = count;
    else if (row.status === "temporarily_unavailable") counts.temporarilyUnavailable = count;
    else if (row.status === "transferred") counts.transferred = count;
    else if (row.status === "retired") counts.retired = count;
  }
  const [qualified] = await db
    .select({ count: sql<number>`count(distinct ${instructorQualifications.instructorId})::int` })
    .from(instructorQualifications);
  const [others] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(schoolPersonnel)
    .leftJoin(instructorProfiles, eq(instructorProfiles.personnelId, schoolPersonnel.id))
    .where(isNull(instructorProfiles.id));
  return { ...counts, qualified: Number(qualified?.count) || 0, others: Number(others?.count) || 0 };
}

export async function instructorDashboardLists() {
  await ensureInstructorModule();
  const recent = async (order: "created" | "updated") =>
    db
      .select({
        id: instructorProfiles.id,
        status: instructorProfiles.status,
        createdAt: instructorProfiles.createdAt,
        updatedAt: instructorProfiles.updatedAt,
        armyNumber: schoolPersonnel.armyNumber,
        rank: schoolPersonnel.rank,
        firstName: schoolPersonnel.firstName,
        surname: schoolPersonnel.surname,
      })
      .from(instructorProfiles)
      .innerJoin(schoolPersonnel, eq(instructorProfiles.personnelId, schoolPersonnel.id))
      .orderBy(order === "created" ? desc(instructorProfiles.createdAt) : desc(instructorProfiles.updatedAt))
      .limit(6);
  const byStatus = async (status: InstructorStatus) =>
    db
      .select({
        id: instructorProfiles.id,
        armyNumber: schoolPersonnel.armyNumber,
        rank: schoolPersonnel.rank,
        firstName: schoolPersonnel.firstName,
        surname: schoolPersonnel.surname,
        updatedAt: instructorProfiles.updatedAt,
      })
      .from(instructorProfiles)
      .innerJoin(schoolPersonnel, eq(instructorProfiles.personnelId, schoolPersonnel.id))
      .where(eq(instructorProfiles.status, status))
      .orderBy(desc(instructorProfiles.updatedAt))
      .limit(6);
  const [added, updated, transferred, retired] = await Promise.all([
    recent("created"),
    recent("updated"),
    byStatus("transferred"),
    byStatus("retired"),
  ]);
  return { added, updated, transferred, retired };
}

export async function lookupPersonnelByArmyNumber(armyNumber: string) {
  await ensureInstructorModule();
  const key = anoKey(armyNumber);
  if (!key) return null;
  const rows = await db.select().from(schoolPersonnel);
  const person = rows.find((row) => anoKey(row.armyNumber) === key);
  if (!person) return null;
  const [profile] = await db
    .select({ id: instructorProfiles.id })
    .from(instructorProfiles)
    .where(eq(instructorProfiles.personnelId, person.id))
    .limit(1);
  return {
    id: person.id,
    sno: person.sno,
    armyNumber: person.armyNumber,
    rank: person.rank,
    firstName: person.firstName,
    middleName: person.middleName,
    surname: person.surname,
    appointment: person.appointment,
    computerNumber: person.computerNumber,
    trade: person.trade,
    education: person.education,
    unit: person.unit,
    remarks: person.remarks,
    instructorId: profile?.id ?? null,
  };
}

export async function recordInstructorAudit(
  user: SessionUser | null,
  action: string,
  instructorId: number | null,
  detail: string,
  previousValue = "",
  newValue = "",
) {
  await ensureInstructorModule();
  await db.insert(instructorAuditEvents).values({
    userId: user?.userId ?? null,
    userName: user?.name ?? "System",
    action,
    instructorId,
    detail,
    previousValue,
    newValue,
  });
}

export async function listInstructorAudit(limit = 200) {
  await ensureInstructorModule();
  return db
    .select({
      id: instructorAuditEvents.id,
      userName: instructorAuditEvents.userName,
      action: instructorAuditEvents.action,
      instructorId: instructorAuditEvents.instructorId,
      detail: instructorAuditEvents.detail,
      previousValue: instructorAuditEvents.previousValue,
      newValue: instructorAuditEvents.newValue,
      createdAt: instructorAuditEvents.createdAt,
      armyNumber: schoolPersonnel.armyNumber,
      rank: schoolPersonnel.rank,
      firstName: schoolPersonnel.firstName,
      surname: schoolPersonnel.surname,
    })
    .from(instructorAuditEvents)
    .leftJoin(instructorProfiles, eq(instructorAuditEvents.instructorId, instructorProfiles.id))
    .leftJoin(schoolPersonnel, eq(instructorProfiles.personnelId, schoolPersonnel.id))
    .orderBy(desc(instructorAuditEvents.createdAt), desc(instructorAuditEvents.id))
    .limit(limit);
}

export async function listCategories() {
  await ensureInstructorModule();
  return db.select().from(instructorCategories).orderBy(asc(instructorCategories.name));
}

export async function addCategory(name: string) {
  await ensureInstructorModule();
  const trimmed = name.trim().replace(/\s+/g, " ");
  if (!trimmed) return { success: false as const, error: "Category name is required." };
  const existing = await listCategories();
  if (existing.some((row) => row.name.toLowerCase() === trimmed.toLowerCase())) {
    return { success: false as const, error: "That category already exists." };
  }
  await db.insert(instructorCategories).values({ name: trimmed, isActive: true });
  return { success: true as const };
}

export async function updateCategory(id: number, name: string) {
  await ensureInstructorModule();
  const trimmed = name.trim().replace(/\s+/g, " ");
  if (!trimmed) return { success: false as const, error: "Category name is required." };
  const existing = await listCategories();
  if (existing.some((row) => row.id !== id && row.name.toLowerCase() === trimmed.toLowerCase())) {
    return { success: false as const, error: "That category already exists." };
  }
  await db.update(instructorCategories).set({ name: trimmed }).where(eq(instructorCategories.id, id));
  return { success: true as const };
}

export async function setCategoryActive(id: number, isActive: boolean) {
  await ensureInstructorModule();
  await db.update(instructorCategories).set({ isActive }).where(eq(instructorCategories.id, id));
  return { success: true as const };
}

/** A category already used by an instructor is deactivated, not deleted. */
export async function deleteCategory(id: number) {
  await ensureInstructorModule();
  const [used] = await db
    .select({ id: instructorProfiles.id })
    .from(instructorProfiles)
    .where(eq(instructorProfiles.categoryId, id))
    .limit(1);
  if (used) {
    await setCategoryActive(id, false);
    return { success: true as const, deactivated: true as const };
  }
  await db.delete(instructorCategories).where(eq(instructorCategories.id, id));
  return { success: true as const, deactivated: false as const };
}

async function recordAppointmentChange(
  instructorId: number,
  title: string,
  categoryId: number | null,
  effectiveDate: string,
  remarks: string,
) {
  const trimmed = title.trim();
  if (!trimmed) return;
  await rememberAppointmentTitle(trimmed);
  const open = await db
    .select({ id: instructorAppointments.id })
    .from(instructorAppointments)
    .where(and(eq(instructorAppointments.instructorId, instructorId), isNull(instructorAppointments.endDate)));
  for (const row of open) {
    await db
      .update(instructorAppointments)
      .set({ endDate: effectiveDate, status: "ended" })
      .where(eq(instructorAppointments.id, row.id));
  }
  await db.insert(instructorAppointments).values({
    instructorId,
    title: trimmed,
    categoryId,
    effectiveDate,
    status: "current",
    remarks: remarks.trim(),
  });
}

export async function addInstructorAppointment(
  instructorId: number,
  input: { title: string; categoryId: number | null; effectiveDate: string; endDate: string; remarks: string },
) {
  await ensureInstructorModule();
  if (!input.title.trim()) return { success: false as const, error: "Appointment title is required." };
  if (!input.effectiveDate) return { success: false as const, error: "Effective date is required." };
  if (input.endDate && input.endDate < input.effectiveDate) {
    return { success: false as const, error: "The end date must be on or after the effective date." };
  }
  await rememberAppointmentTitle(input.title);
  if (!input.endDate) {
    const current = await db
      .select({ id: instructorAppointments.id })
      .from(instructorAppointments)
      .where(and(eq(instructorAppointments.instructorId, instructorId), isNull(instructorAppointments.endDate)));
    for (const row of current) {
      await db
        .update(instructorAppointments)
        .set({ endDate: input.effectiveDate, status: "ended" })
        .where(eq(instructorAppointments.id, row.id));
    }
  }
  await db.insert(instructorAppointments).values({
    instructorId,
    title: input.title.trim(),
    categoryId: input.categoryId,
    effectiveDate: input.effectiveDate,
    endDate: input.endDate || null,
    status: input.endDate ? "ended" : "current",
    remarks: input.remarks.trim(),
  });
  if (!input.endDate) {
    const [profile] = await db
      .select({ personnelId: instructorProfiles.personnelId })
      .from(instructorProfiles)
      .where(eq(instructorProfiles.id, instructorId))
      .limit(1);
    if (profile) {
      await db
        .update(schoolPersonnel)
        .set({ appointment: input.title.trim(), updatedAt: new Date() })
        .where(eq(schoolPersonnel.id, profile.personnelId));
    }
  }
  return { success: true as const };
}

export async function listAppointmentHistory() {
  await ensureInstructorModule();
  return db
    .select({
      id: instructorAppointments.id,
      title: instructorAppointments.title,
      effectiveDate: instructorAppointments.effectiveDate,
      endDate: instructorAppointments.endDate,
      status: instructorAppointments.status,
      remarks: instructorAppointments.remarks,
      category: instructorCategories.name,
      instructorId: instructorProfiles.id,
      armyNumber: schoolPersonnel.armyNumber,
      rank: schoolPersonnel.rank,
      firstName: schoolPersonnel.firstName,
      surname: schoolPersonnel.surname,
    })
    .from(instructorAppointments)
    .innerJoin(instructorProfiles, eq(instructorAppointments.instructorId, instructorProfiles.id))
    .innerJoin(schoolPersonnel, eq(instructorProfiles.personnelId, schoolPersonnel.id))
    .leftJoin(instructorCategories, eq(instructorAppointments.categoryId, instructorCategories.id))
    .orderBy(desc(instructorAppointments.effectiveDate), desc(instructorAppointments.id));
}

export async function listSpecializations() {
  await ensureInstructorModule();
  return db.select().from(instructorSpecializations).orderBy(asc(instructorSpecializations.name));
}

export async function addSpecialization(name: string) {
  await ensureInstructorModule();
  const trimmed = name.trim().replace(/\s+/g, " ");
  if (!trimmed) return { success: false as const, error: "Specialization name is required." };
  const existing = await listSpecializations();
  if (existing.some((row) => row.name.toLowerCase() === trimmed.toLowerCase())) {
    return { success: false as const, error: "That specialization already exists." };
  }
  await db.insert(instructorSpecializations).values({ name: trimmed });
  return { success: true as const };
}

export async function listAppointmentTitles() {
  await ensureInstructorModule();
  return db.select().from(instructorAppointmentTitles).orderBy(asc(instructorAppointmentTitles.name));
}

export async function addAppointmentTitle(name: string) {
  await ensureInstructorModule();
  const trimmed = name.trim().replace(/\s+/g, " ");
  if (!trimmed) return { success: false as const, error: "Appointment title is required." };
  await rememberAppointmentTitle(trimmed);
  return { success: true as const };
}

async function rememberAppointmentTitle(name: string) {
  const trimmed = name.trim().replace(/\s+/g, " ");
  if (!trimmed) return;
  const existing = await db.select({ name: instructorAppointmentTitles.name }).from(instructorAppointmentTitles);
  if (existing.some((row) => row.name.toLowerCase() === trimmed.toLowerCase())) return;
  await db.insert(instructorAppointmentTitles).values({ name: trimmed });
}

export async function listInstructorSpecializations(instructorId: number) {
  await ensureInstructorModule();
  return db
    .select({
      id: instructorSpecializations.id,
      name: instructorSpecializations.name,
    })
    .from(instructorSpecializationLinks)
    .innerJoin(
      instructorSpecializations,
      eq(instructorSpecializationLinks.specializationId, instructorSpecializations.id),
    )
    .where(eq(instructorSpecializationLinks.instructorId, instructorId))
    .orderBy(asc(instructorSpecializations.name));
}

export async function setInstructorSpecializations(instructorId: number, specializationIds: number[]) {
  await ensureInstructorModule();
  await db.delete(instructorSpecializationLinks).where(eq(instructorSpecializationLinks.instructorId, instructorId));
  const unique = [...new Set(specializationIds.filter((id) => Number.isFinite(id) && id > 0))];
  if (unique.length === 0) return;
  await db.insert(instructorSpecializationLinks).values(
    unique.map((specializationId) => ({ instructorId, specializationId })),
  );
}

export async function listAllQualifications() {
  await ensureInstructorModule();
  return db
    .select({
      id: instructorQualifications.id,
      title: instructorQualifications.title,
      institution: instructorQualifications.institution,
      yearCompleted: instructorQualifications.yearCompleted,
      qualificationType: instructorQualifications.qualificationType,
      specialization: instructorQualifications.specialization,
      verificationStatus: instructorQualifications.verificationStatus,
      instructorId: instructorProfiles.id,
      armyNumber: schoolPersonnel.armyNumber,
      rank: schoolPersonnel.rank,
      firstName: schoolPersonnel.firstName,
      middleName: schoolPersonnel.middleName,
      surname: schoolPersonnel.surname,
      status: instructorProfiles.status,
    })
    .from(instructorQualifications)
    .innerJoin(instructorProfiles, eq(instructorQualifications.instructorId, instructorProfiles.id))
    .innerJoin(schoolPersonnel, eq(instructorProfiles.personnelId, schoolPersonnel.id))
    .orderBy(asc(schoolPersonnel.surname), asc(instructorQualifications.title));
}

export async function saveInstructorProfilePhoto(instructorId: number, file: File) {
  await ensureInstructorModule();
  const [current] = await db
    .select({ photoPath: instructorProfiles.photoPath })
    .from(instructorProfiles)
    .where(eq(instructorProfiles.id, instructorId))
    .limit(1);
  if (!current) return { success: false as const, error: "Instructor not found." };
  const saved = await saveInstructorPhoto(instructorId, file);
  if ("error" in saved) return { success: false as const, error: saved.error };
  await db
    .update(instructorProfiles)
    .set({ photoPath: saved.path, updatedAt: new Date() })
    .where(eq(instructorProfiles.id, instructorId));
  await removeInstructorPhotoFile(current.photoPath);
  return { success: true as const, path: saved.path };
}

export async function instructorCategoryId(instructorId: number) {
  await ensureInstructorModule();
  const [row] = await db
    .select({ categoryId: instructorProfiles.categoryId })
    .from(instructorProfiles)
    .where(eq(instructorProfiles.id, instructorId))
    .limit(1);
  return row?.categoryId ?? null;
}

export async function saveInstructorRegistrationDetails(
  instructorId: number,
  input: { designation: string; categoryId: number | null; dateAppointed: string; remarks: string; appointment: string },
) {
  await ensureInstructorModule();
  await db
    .update(instructorProfiles)
    .set({
      designation: input.designation.trim(),
      categoryId: input.categoryId,
      dateAppointed: input.dateAppointed || null,
      instructorRemarks: input.remarks.trim(),
      updatedAt: new Date(),
    })
    .where(eq(instructorProfiles.id, instructorId));
  if (input.appointment.trim()) {
    await recordAppointmentChange(
      instructorId,
      input.appointment,
      input.categoryId,
      input.dateAppointed || schoolToday(),
      input.remarks,
    );
  }
}
