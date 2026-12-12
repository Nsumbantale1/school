CREATE TABLE IF NOT EXISTS "instructors" (
	"id" varchar(80) PRIMARY KEY NOT NULL,
	"sno" text NOT NULL,
	"army_number" text DEFAULT '' NOT NULL,
	"rank" text NOT NULL,
	"first_name" text NOT NULL,
	"middle_name" text DEFAULT '' NOT NULL,
	"surname" text NOT NULL,
	"appointment" text DEFAULT '' NOT NULL,
	"trade" text DEFAULT '' NOT NULL,
	"education" text DEFAULT '' NOT NULL,
	"marital_status" text DEFAULT '' NOT NULL,
	"unit" text DEFAULT '' NOT NULL,
	"remarks" text DEFAULT '' NOT NULL,
	"archived" boolean DEFAULT false NOT NULL,
	"source" varchar(10) DEFAULT 'seed' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_instructors_rank" ON "instructors" USING btree ("rank");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_instructors_surname" ON "instructors" USING btree ("surname");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_instructors_archived" ON "instructors" USING btree ("archived");
