CREATE TABLE IF NOT EXISTS "school_personnel" (
	"id" serial PRIMARY KEY NOT NULL,
	"sno" text DEFAULT '' NOT NULL,
	"army_number" text NOT NULL,
	"rank" text NOT NULL,
	"first_name" text NOT NULL,
	"middle_name" text DEFAULT '' NOT NULL,
	"surname" text NOT NULL,
	"appointment" text DEFAULT '' NOT NULL,
	"computer_number" text DEFAULT '' NOT NULL,
	"trade" text DEFAULT '' NOT NULL,
	"education" text DEFAULT '' NOT NULL,
	"marital_status" text DEFAULT '' NOT NULL,
	"unit" text DEFAULT '' NOT NULL,
	"remarks" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "school_personnel_army_key" ON "school_personnel" (upper(replace("army_number", ' ', '')));
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_school_personnel_rank" ON "school_personnel" ("rank");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "instructor_profiles" (
	"id" serial PRIMARY KEY NOT NULL,
	"personnel_id" integer NOT NULL,
	"student_army_number" varchar(20),
	"is_active" boolean DEFAULT true NOT NULL,
	"availability" text DEFAULT 'available' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "instructor_profiles_personnel_id_unique" UNIQUE("personnel_id"),
	CONSTRAINT "instructor_profiles_availability_check" CHECK ("availability" in ('available', 'on_leave'))
);
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "instructor_profiles" ADD CONSTRAINT "instructor_profiles_personnel_id_school_personnel_id_fk" FOREIGN KEY ("personnel_id") REFERENCES "public"."school_personnel"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "instructor_profiles" ADD CONSTRAINT "instructor_profiles_student_army_number_students_army_number_fk" FOREIGN KEY ("student_army_number") REFERENCES "public"."students"("army_number") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_instructor_profiles_active" ON "instructor_profiles" ("is_active");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_instructor_profiles_student" ON "instructor_profiles" ("student_army_number");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "instructor_qualifications" (
	"id" serial PRIMARY KEY NOT NULL,
	"instructor_id" integer NOT NULL,
	"title" text NOT NULL,
	"institution" text DEFAULT '' NOT NULL,
	"year_completed" text DEFAULT '' NOT NULL,
	"notes" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "instructor_qualifications" ADD CONSTRAINT "instructor_qualifications_instructor_id_instructor_profiles_id_fk" FOREIGN KEY ("instructor_id") REFERENCES "public"."instructor_profiles"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_instructor_qualifications_instructor" ON "instructor_qualifications" ("instructor_id");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "instructor_course_assignments" (
	"id" serial PRIMARY KEY NOT NULL,
	"instructor_id" integer NOT NULL,
	"course_id" integer NOT NULL,
	"intake_id" integer,
	"subject_id" integer,
	"duty" text DEFAULT 'Instructor' NOT NULL,
	"starts_on" date NOT NULL,
	"ends_on" date,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "instructor_course_assignments" ADD CONSTRAINT "instructor_course_assignments_instructor_id_fk" FOREIGN KEY ("instructor_id") REFERENCES "public"."instructor_profiles"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "instructor_course_assignments" ADD CONSTRAINT "instructor_course_assignments_course_id_fk" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("course_id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "instructor_course_assignments" ADD CONSTRAINT "instructor_course_assignments_intake_id_fk" FOREIGN KEY ("intake_id") REFERENCES "public"."course_intakes"("intake_id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "instructor_course_assignments" ADD CONSTRAINT "instructor_course_assignments_subject_id_fk" FOREIGN KEY ("subject_id") REFERENCES "public"."course_subjects"("subject_id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_instructor_assignments_instructor" ON "instructor_course_assignments" ("instructor_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_instructor_assignments_course" ON "instructor_course_assignments" ("course_id");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "instructor_timetable_slots" (
	"id" serial PRIMARY KEY NOT NULL,
	"instructor_id" integer NOT NULL,
	"assignment_id" integer,
	"course_id" integer,
	"subject_name" text NOT NULL,
	"session_date" date NOT NULL,
	"starts_at" time NOT NULL,
	"ends_at" time NOT NULL,
	"venue" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "instructor_timetable_slots" ADD CONSTRAINT "instructor_timetable_slots_instructor_id_fk" FOREIGN KEY ("instructor_id") REFERENCES "public"."instructor_profiles"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "instructor_timetable_slots" ADD CONSTRAINT "instructor_timetable_slots_assignment_id_fk" FOREIGN KEY ("assignment_id") REFERENCES "public"."instructor_course_assignments"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "instructor_timetable_slots" ADD CONSTRAINT "instructor_timetable_slots_course_id_fk" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("course_id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_instructor_slots_instructor" ON "instructor_timetable_slots" ("instructor_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_instructor_slots_date" ON "instructor_timetable_slots" ("session_date");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "instructor_availability_periods" (
	"id" serial PRIMARY KEY NOT NULL,
	"instructor_id" integer NOT NULL,
	"status" text NOT NULL,
	"starts_on" date NOT NULL,
	"ends_on" date NOT NULL,
	"note" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "instructor_availability_periods" ADD CONSTRAINT "instructor_availability_periods_instructor_id_fk" FOREIGN KEY ("instructor_id") REFERENCES "public"."instructor_profiles"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_instructor_availability_instructor" ON "instructor_availability_periods" ("instructor_id");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "instructor_performance_reviews" (
	"id" serial PRIMARY KEY NOT NULL,
	"instructor_id" integer NOT NULL,
	"period_label" text NOT NULL,
	"score" numeric(5, 2) NOT NULL,
	"remarks" text DEFAULT '' NOT NULL,
	"recorded_by" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "instructor_performance_reviews" ADD CONSTRAINT "instructor_performance_reviews_instructor_id_fk" FOREIGN KEY ("instructor_id") REFERENCES "public"."instructor_profiles"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "instructor_performance_reviews" ADD CONSTRAINT "instructor_performance_reviews_recorded_by_users_id_fk" FOREIGN KEY ("recorded_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_instructor_performance_instructor" ON "instructor_performance_reviews" ("instructor_id");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "instructor_module_seed" (
	"id" integer PRIMARY KEY NOT NULL,
	"seeded_at" timestamp with time zone DEFAULT now() NOT NULL
);
