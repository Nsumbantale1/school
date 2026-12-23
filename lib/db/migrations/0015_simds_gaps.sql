ALTER TABLE "instructor_profiles" ADD COLUMN IF NOT EXISTS "designation" text DEFAULT '' NOT NULL;
--> statement-breakpoint
ALTER TABLE "instructor_profiles" ADD COLUMN IF NOT EXISTS "date_appointed" date;
--> statement-breakpoint
ALTER TABLE "instructor_profiles" ADD COLUMN IF NOT EXISTS "instructor_remarks" text DEFAULT '' NOT NULL;
--> statement-breakpoint
ALTER TABLE "instructor_categories" ADD COLUMN IF NOT EXISTS "is_active" boolean DEFAULT true NOT NULL;
--> statement-breakpoint
ALTER TABLE "instructor_qualifications" ADD COLUMN IF NOT EXISTS "qualification_type" text DEFAULT '' NOT NULL;
--> statement-breakpoint
ALTER TABLE "instructor_qualifications" ADD COLUMN IF NOT EXISTS "specialization" text DEFAULT '' NOT NULL;
--> statement-breakpoint
ALTER TABLE "instructor_qualifications" ADD COLUMN IF NOT EXISTS "verification_status" text DEFAULT 'pending' NOT NULL;
--> statement-breakpoint
ALTER TABLE "instructor_audit_events" ADD COLUMN IF NOT EXISTS "previous_value" text DEFAULT '' NOT NULL;
--> statement-breakpoint
ALTER TABLE "instructor_audit_events" ADD COLUMN IF NOT EXISTS "new_value" text DEFAULT '' NOT NULL;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "instructor_status_history" (
	"id" serial PRIMARY KEY NOT NULL,
	"instructor_id" integer NOT NULL,
	"previous_status" text NOT NULL,
	"new_status" text NOT NULL,
	"effective_date" date NOT NULL,
	"reason" text DEFAULT '' NOT NULL,
	"destination_unit" text DEFAULT '' NOT NULL,
	"remarks" text DEFAULT '' NOT NULL,
	"changed_by" integer,
	"changed_by_name" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_instructor_status_history_instructor" ON "instructor_status_history" ("instructor_id");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "instructor_appointments" (
	"id" serial PRIMARY KEY NOT NULL,
	"instructor_id" integer NOT NULL,
	"title" text NOT NULL,
	"category_id" integer,
	"effective_date" date NOT NULL,
	"end_date" date,
	"status" text DEFAULT 'current' NOT NULL,
	"remarks" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_instructor_appointments_instructor" ON "instructor_appointments" ("instructor_id");
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "instructor_status_history" ADD CONSTRAINT "instructor_status_history_instructor_id_instructor_profiles_id_fk" FOREIGN KEY ("instructor_id") REFERENCES "public"."instructor_profiles"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "instructor_appointments" ADD CONSTRAINT "instructor_appointments_instructor_id_instructor_profiles_id_fk" FOREIGN KEY ("instructor_id") REFERENCES "public"."instructor_profiles"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
