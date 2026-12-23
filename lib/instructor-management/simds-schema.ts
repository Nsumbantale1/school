import { sql } from "drizzle-orm";
import { db } from "@/lib/db";

/** Additive SIMDS columns and tables. Safe to run on a database that already has the instructor module. */
export async function ensureSimdsSchema() {
  await db.execute(sql`ALTER TABLE instructor_profiles ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'active'`);
  await db.execute(sql`ALTER TABLE instructor_profiles ADD COLUMN IF NOT EXISTS photo_path text`);
  await db.execute(sql`ALTER TABLE instructor_profiles ADD COLUMN IF NOT EXISTS category_id integer`);
  await db.execute(sql`CREATE INDEX IF NOT EXISTS idx_instructor_profiles_status ON instructor_profiles (status)`);
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS instructor_categories (
      id serial PRIMARY KEY,
      name text NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now()
    )
  `);
  await db.execute(sql`CREATE UNIQUE INDEX IF NOT EXISTS instructor_categories_name_key ON instructor_categories (lower(name))`);
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS instructor_specializations (
      id serial PRIMARY KEY,
      name text NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now()
    )
  `);
  await db.execute(sql`CREATE UNIQUE INDEX IF NOT EXISTS instructor_specializations_name_key ON instructor_specializations (lower(name))`);
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS instructor_specialization_links (
      id serial PRIMARY KEY,
      instructor_id integer NOT NULL REFERENCES instructor_profiles(id) ON DELETE CASCADE,
      specialization_id integer NOT NULL REFERENCES instructor_specializations(id) ON DELETE CASCADE,
      created_at timestamptz NOT NULL DEFAULT now()
    )
  `);
  await db.execute(sql`
    CREATE UNIQUE INDEX IF NOT EXISTS instructor_specialization_links_pair
    ON instructor_specialization_links (instructor_id, specialization_id)
  `);
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS instructor_appointment_titles (
      id serial PRIMARY KEY,
      name text NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now()
    )
  `);
  await db.execute(sql`CREATE UNIQUE INDEX IF NOT EXISTS instructor_appointment_titles_name_key ON instructor_appointment_titles (lower(name))`);
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS instructor_audit_events (
      id serial PRIMARY KEY,
      user_id integer REFERENCES users(id) ON DELETE SET NULL,
      user_name text NOT NULL DEFAULT '',
      action text NOT NULL,
      instructor_id integer REFERENCES instructor_profiles(id) ON DELETE SET NULL,
      detail text NOT NULL DEFAULT '',
      created_at timestamptz NOT NULL DEFAULT now()
    )
  `);
  await db.execute(sql`
    DO $$ BEGIN
      ALTER TABLE instructor_profiles
        ADD CONSTRAINT instructor_profiles_status_check
        CHECK (status IN ('active', 'temporarily_unavailable', 'transferred', 'retired'));
    EXCEPTION
      WHEN duplicate_object THEN null;
    END $$
  `);
  await db.execute(sql`
    DO $$ BEGIN
      ALTER TABLE instructor_profiles
        ADD CONSTRAINT instructor_profiles_category_id_instructor_categories_id_fk
        FOREIGN KEY (category_id) REFERENCES instructor_categories(id) ON DELETE SET NULL;
    EXCEPTION
      WHEN duplicate_object THEN null;
    END $$
  `);

  await db.execute(sql`
    UPDATE instructor_profiles
    SET status = CASE
      WHEN is_active = false THEN 'retired'
      WHEN availability = 'on_leave' THEN 'temporarily_unavailable'
      ELSE 'active'
    END
    WHERE status = 'active'
      AND (is_active = false OR availability = 'on_leave')
      AND NOT EXISTS (SELECT 1 FROM instructor_module_seed WHERE id = 2)
  `);
  await db.execute(sql`
    UPDATE instructor_profiles
    SET is_active = (status IN ('active', 'temporarily_unavailable'))
    WHERE NOT EXISTS (SELECT 1 FROM instructor_module_seed WHERE id = 2)
  `);
  await db.execute(sql`
    INSERT INTO instructor_appointment_titles (name)
    SELECT DISTINCT trim(person.appointment)
    FROM instructor_profiles AS profile
    JOIN school_personnel AS person ON person.id = profile.personnel_id
    WHERE trim(person.appointment) <> ''
      AND NOT EXISTS (
        SELECT 1 FROM instructor_appointment_titles AS title
        WHERE lower(title.name) = lower(trim(person.appointment))
      )
  `);
  await db.execute(sql`INSERT INTO instructor_module_seed (id) VALUES (2) ON CONFLICT DO NOTHING`);

  await db.execute(sql`ALTER TABLE instructor_profiles ADD COLUMN IF NOT EXISTS designation text NOT NULL DEFAULT ''`);
  await db.execute(sql`ALTER TABLE instructor_profiles ADD COLUMN IF NOT EXISTS date_appointed date`);
  await db.execute(sql`ALTER TABLE instructor_profiles ADD COLUMN IF NOT EXISTS instructor_remarks text NOT NULL DEFAULT ''`);
  await db.execute(sql`ALTER TABLE instructor_categories ADD COLUMN IF NOT EXISTS is_active boolean NOT NULL DEFAULT true`);
  await db.execute(sql`ALTER TABLE instructor_qualifications ADD COLUMN IF NOT EXISTS qualification_type text NOT NULL DEFAULT ''`);
  await db.execute(sql`ALTER TABLE instructor_qualifications ADD COLUMN IF NOT EXISTS specialization text NOT NULL DEFAULT ''`);
  await db.execute(sql`ALTER TABLE instructor_qualifications ADD COLUMN IF NOT EXISTS verification_status text NOT NULL DEFAULT 'pending'`);
  await db.execute(sql`ALTER TABLE instructor_audit_events ADD COLUMN IF NOT EXISTS previous_value text NOT NULL DEFAULT ''`);
  await db.execute(sql`ALTER TABLE instructor_audit_events ADD COLUMN IF NOT EXISTS new_value text NOT NULL DEFAULT ''`);
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS instructor_status_history (
      id serial PRIMARY KEY,
      instructor_id integer NOT NULL REFERENCES instructor_profiles(id) ON DELETE CASCADE,
      previous_status text NOT NULL,
      new_status text NOT NULL,
      effective_date date NOT NULL,
      reason text NOT NULL DEFAULT '',
      destination_unit text NOT NULL DEFAULT '',
      remarks text NOT NULL DEFAULT '',
      changed_by integer REFERENCES users(id) ON DELETE SET NULL,
      changed_by_name text NOT NULL DEFAULT '',
      created_at timestamptz NOT NULL DEFAULT now()
    )
  `);
  await db.execute(sql`CREATE INDEX IF NOT EXISTS idx_instructor_status_history_instructor ON instructor_status_history (instructor_id)`);
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS instructor_appointments (
      id serial PRIMARY KEY,
      instructor_id integer NOT NULL REFERENCES instructor_profiles(id) ON DELETE CASCADE,
      title text NOT NULL,
      category_id integer REFERENCES instructor_categories(id) ON DELETE SET NULL,
      effective_date date NOT NULL,
      end_date date,
      status text NOT NULL DEFAULT 'current',
      remarks text NOT NULL DEFAULT '',
      created_at timestamptz NOT NULL DEFAULT now()
    )
  `);
  await db.execute(sql`CREATE INDEX IF NOT EXISTS idx_instructor_appointments_instructor ON instructor_appointments (instructor_id)`);
  await db.execute(sql`
    INSERT INTO instructor_categories (name)
    SELECT seed.name
    FROM (VALUES
      ('Gunnery'),
      ('Artillery Technical'),
      ('Artillery Armament'),
      ('Tactics'),
      ('Administration'),
      ('Communications'),
      ('Other')
    ) AS seed(name)
    WHERE NOT EXISTS (SELECT 1 FROM instructor_categories)
  `);
}
