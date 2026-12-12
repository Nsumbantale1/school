import {
  pgTable,
  text,
  boolean,
  timestamp,
  varchar,
  index,
} from "drizzle-orm/pg-core";

/**
 * School nominal roll. Computer numbers are intentionally not stored.
 * The December 2026 roster is inserted when this table is empty.
 */
export const instructors = pgTable(
  "instructors",
  {
    id: varchar("id", { length: 80 }).primaryKey(),
    sno: text("sno").notNull(),
    armyNumber: text("army_number").notNull().default(""),
    rank: text("rank").notNull(),
    firstName: text("first_name").notNull(),
    middleName: text("middle_name").notNull().default(""),
    surname: text("surname").notNull(),
    appointment: text("appointment").notNull().default(""),
    trade: text("trade").notNull().default(""),
    education: text("education").notNull().default(""),
    maritalStatus: text("marital_status").notNull().default(""),
    unit: text("unit").notNull().default(""),
    remarks: text("remarks").notNull().default(""),
    archived: boolean("archived").notNull().default(false),
    source: varchar("source", { length: 10 }).notNull().default("seed"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("idx_instructors_rank").on(table.rank),
    index("idx_instructors_surname").on(table.surname),
    index("idx_instructors_archived").on(table.archived),
  ],
);

export type InstructorRow = typeof instructors.$inferSelect;
export type NewInstructorRow = typeof instructors.$inferInsert;
