CREATE INDEX IF NOT EXISTS "idx_result_created" ON "results" ("created_at" DESC);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_enroll_created" ON "enrollments" ("created_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_app_notifications_kind" ON "app_notifications" ("user_id", "is_read", "kind");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_doc_student_description" ON "documents" ("student_army_number", "description");
