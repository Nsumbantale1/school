import {
  pgTable,
  serial,
  text,
  boolean,
  timestamp,
  integer,
  date,
  time,
  numeric,
  varchar,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { students } from "./students";
import { users } from "./users";
import { courses } from "./courses";
import { courseIntakes } from "./course-intakes";
import { courseSubjects } from "./course-subjects";

/** School nominal roll. A row here is a person, not automatically an instructor. */
export const schoolPersonnel = pgTable(
  "school_personnel",
  {
    id: serial("id").primaryKey(),
    sno: text("sno").notNull().default(""),
    armyNumber: text("army_number").notNull(),
    rank: text("rank").notNull(),
    firstName: text("first_name").notNull(),
    middleName: text("middle_name").notNull().default(""),
    surname: text("surname").notNull(),
    appointment: text("appointment").notNull().default(""),
    computerNumber: text("computer_number").notNull().default(""),
    trade: text("trade").notNull().default(""),
    education: text("education").notNull().default(""),
    maritalStatus: text("marital_status").notNull().default(""),
    unit: text("unit").notNull().default(""),
    remarks: text("remarks").notNull().default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("school_personnel_army_key").on(sql`upper(replace(${table.armyNumber}, ' ', ''))`),
    index("idx_school_personnel_rank").on(table.rank),
  ],
);

export const instructorProfiles = pgTable(
  "instructor_profiles",
  {
    id: serial("id").primaryKey(),
    personnelId: integer("personnel_id")
      .notNull()
      .unique()
      .references(() => schoolPersonnel.id, { onDelete: "cascade" }),
    studentArmyNumber: varchar("student_army_number", { length: 20 }).references(
      () => students.armyNumber,
      { onDelete: "set null" },
    ),
    isActive: boolean("is_active").notNull().default(true),
    availability: text("availability").notNull().default("available"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_instructor_profiles_active").on(table.isActive),
    index("idx_instructor_profiles_student").on(table.studentArmyNumber),
  ],
);

export const instructorQualifications = pgTable(
  "instructor_qualifications",
  {
    id: serial("id").primaryKey(),
    instructorId: integer("instructor_id")
      .notNull()
      .references(() => instructorProfiles.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    institution: text("institution").notNull().default(""),
    yearCompleted: text("year_completed").notNull().default(""),
    notes: text("notes").notNull().default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("idx_instructor_qualifications_instructor").on(table.instructorId)],
);

export const instructorCourseAssignments = pgTable(
  "instructor_course_assignments",
  {
    id: serial("id").primaryKey(),
    instructorId: integer("instructor_id")
      .notNull()
      .references(() => instructorProfiles.id, { onDelete: "cascade" }),
    courseId: integer("course_id")
      .notNull()
      .references(() => courses.courseId, { onDelete: "cascade" }),
    intakeId: integer("intake_id").references(() => courseIntakes.intakeId, { onDelete: "set null" }),
    subjectId: integer("subject_id").references(() => courseSubjects.subjectId, { onDelete: "set null" }),
    duty: text("duty").notNull().default("Instructor"),
    startsOn: date("starts_on").notNull(),
    endsOn: date("ends_on"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_instructor_assignments_instructor").on(table.instructorId),
    index("idx_instructor_assignments_course").on(table.courseId),
  ],
);

export const instructorTimetableSlots = pgTable(
  "instructor_timetable_slots",
  {
    id: serial("id").primaryKey(),
    instructorId: integer("instructor_id")
      .notNull()
      .references(() => instructorProfiles.id, { onDelete: "cascade" }),
    assignmentId: integer("assignment_id").references(() => instructorCourseAssignments.id, {
      onDelete: "set null",
    }),
    courseId: integer("course_id").references(() => courses.courseId, { onDelete: "set null" }),
    subjectName: text("subject_name").notNull(),
    sessionDate: date("session_date").notNull(),
    startsAt: time("starts_at").notNull(),
    endsAt: time("ends_at").notNull(),
    venue: text("venue").notNull().default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_instructor_slots_instructor").on(table.instructorId),
    index("idx_instructor_slots_date").on(table.sessionDate),
  ],
);

export const instructorAvailabilityPeriods = pgTable(
  "instructor_availability_periods",
  {
    id: serial("id").primaryKey(),
    instructorId: integer("instructor_id")
      .notNull()
      .references(() => instructorProfiles.id, { onDelete: "cascade" }),
    status: text("status").notNull(),
    startsOn: date("starts_on").notNull(),
    endsOn: date("ends_on").notNull(),
    note: text("note").notNull().default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("idx_instructor_availability_instructor").on(table.instructorId)],
);

export const instructorPerformanceReviews = pgTable(
  "instructor_performance_reviews",
  {
    id: serial("id").primaryKey(),
    instructorId: integer("instructor_id")
      .notNull()
      .references(() => instructorProfiles.id, { onDelete: "cascade" }),
    periodLabel: text("period_label").notNull(),
    score: numeric("score", { precision: 5, scale: 2 }).notNull(),
    remarks: text("remarks").notNull().default(""),
    recordedBy: integer("recorded_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("idx_instructor_performance_instructor").on(table.instructorId)],
);

/** Set after the December 2026 roll has been loaded once. Later deletes are not restored. */
export const instructorModuleSeed = pgTable("instructor_module_seed", {
  id: integer("id").primaryKey(),
  seededAt: timestamp("seeded_at", { withTimezone: true }).notNull().defaultNow(),
});
