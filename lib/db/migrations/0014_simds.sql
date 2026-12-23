ALTER TABLE "instructor_profiles" ADD COLUMN IF NOT EXISTS "status" text DEFAULT 'active' NOT NULL;
--> statement-breakpoint
ALTER TABLE "instructor_profiles" ADD COLUMN IF NOT EXISTS "photo_path" text;
--> statement-breakpoint
ALTER TABLE "instructor_profiles" ADD COLUMN IF NOT EXISTS "category_id" integer;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_instructor_profiles_status" ON "instructor_profiles" ("status");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "instructor_categories" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "instructor_categories_name_key" ON "instructor_categories" (lower("name"));
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "instructor_specializations" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "instructor_specializations_name_key" ON "instructor_specializations" (lower("name"));
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "instructor_specialization_links" (
	"id" serial PRIMARY KEY NOT NULL,
	"instructor_id" integer NOT NULL,
	"specialization_id" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "instructor_specialization_links_pair" ON "instructor_specialization_links" ("instructor_id", "specialization_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_instructor_specialization_links_instructor" ON "instructor_specialization_links" ("instructor_id");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "instructor_appointment_titles" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "instructor_appointment_titles_name_key" ON "instructor_appointment_titles" (lower("name"));
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "instructor_audit_events" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer,
	"user_name" text DEFAULT '' NOT NULL,
	"action" text NOT NULL,
	"instructor_id" integer,
	"detail" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_instructor_audit_created" ON "instructor_audit_events" ("created_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_instructor_audit_instructor" ON "instructor_audit_events" ("instructor_id");
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "instructor_profiles" ADD CONSTRAINT "instructor_profiles_category_id_instructor_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."instructor_categories"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "instructor_specialization_links" ADD CONSTRAINT "instructor_specialization_links_instructor_id_instructor_profiles_id_fk" FOREIGN KEY ("instructor_id") REFERENCES "public"."instructor_profiles"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "instructor_specialization_links" ADD CONSTRAINT "instructor_specialization_links_specialization_id_instructor_specializations_id_fk" FOREIGN KEY ("specialization_id") REFERENCES "public"."instructor_specializations"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "instructor_audit_events" ADD CONSTRAINT "instructor_audit_events_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "instructor_audit_events" ADD CONSTRAINT "instructor_audit_events_instructor_id_instructor_profiles_id_fk" FOREIGN KEY ("instructor_id") REFERENCES "public"."instructor_profiles"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "instructor_profiles" ADD CONSTRAINT "instructor_profiles_status_check" CHECK ("status" in ('active', 'temporarily_unavailable', 'transferred', 'retired'));
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
UPDATE "instructor_profiles"
SET "status" = CASE
  WHEN "is_active" = false THEN 'retired'
  WHEN "availability" = 'on_leave' THEN 'temporarily_unavailable'
  ELSE 'active'
END
WHERE "status" = 'active' AND ("is_active" = false OR "availability" = 'on_leave');
--> statement-breakpoint
UPDATE "instructor_profiles"
SET "is_active" = ("status" IN ('active', 'temporarily_unavailable'));
