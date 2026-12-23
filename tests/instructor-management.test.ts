import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { NOMINAL_ROLL } from "../lib/instructor-management/nominal-roll";
import {
  filterPersonnel,
  filterRegistry,
  instructorStats,
  isInstructorAppointment,
  maritalStatusLabel,
  personnelHeading,
  parseRosterRows,
  previewPeople,
  slotConflict,
  detectRosterHeaders,
  statusFromLegacy,
  validatePerson,
  type RegistryRow,
} from "../lib/instructor-management/roster";
describe("instructor management roll", () => {
  const instructors = NOMINAL_ROLL.filter((person) => isInstructorAppointment(person.appointment));

  it("keeps the 442 personnel rows and does not mark every person as an instructor", () => {
    assert.equal(NOMINAL_ROLL.length, 442);
    assert.equal(new Set(NOMINAL_ROLL.map((person) => person.ano.replace(/\s+/g, "").toUpperCase())).size, 442);
    assert.equal(instructors.length, 96);
    assert.ok(instructors.length < NOMINAL_ROLL.length);
    assert.equal(instructors.every((person) => person.computerNumber.trim() !== ""), true);
  });

  it("keeps sheet values and does not invent people from the mockup", () => {
    const masangura = NOMINAL_ROLL.find((person) => person.ano === "P 8582");
    assert.equal(masangura?.computerNumber, "3179");
    assert.equal(masangura?.surname, "Masangura");
    assert.equal(isInstructorAppointment(masangura?.appointment ?? ""), false);
    assert.equal(
      NOMINAL_ROLL.some((person) => person.firstName === "Daniel" && person.surname === "Mollel"),
      false,
    );
    assert.equal(
      NOMINAL_ROLL.some((person) => person.surname === "Mwakagenda"),
      false,
    );
  });

  it("requires a computer number and rejects a duplicate army number", () => {
    const person = { ...NOMINAL_ROLL[0], computerNumber: "" };
    assert.match(validatePerson(person, new Set()) ?? "", /C\/NO/);
    const duplicate = NOMINAL_ROLL[0];
    assert.match(
      validatePerson(duplicate, new Set([duplicate.ano.replace(/\s+/g, "").toUpperCase()])) ?? "",
      /army number/i,
    );
  });

  it("counts the four instructor statuses from records", () => {
    const stats = instructorStats([
      { status: "active", rank: "Maj" },
      { status: "active", rank: "Capt" },
      { status: "temporarily_unavailable", rank: "Col" },
      { status: "transferred", rank: "Lt" },
      { status: "retired", rank: "Sgt" },
    ]);
    assert.deepEqual(stats, {
      total: 5,
      active: 2,
      temporarilyUnavailable: 1,
      transferred: 1,
      retired: 1,
      senior: 1,
    });
  });

  it("detects timetable conflicts and skips summary rows", () => {
    const message = slotConflict(
      [{ sessionDate: "2026-12-15", startsAt: "08:00", endsAt: "09:00" }],
      [],
      { sessionDate: "2026-12-15", startsAt: "08:30", endsAt: "10:00", venue: "" },
    );
    assert.match(message ?? "", /already has a lesson/);
    const venue = slotConflict(
      [],
      [{ sessionDate: "2026-12-15", startsAt: "08:00", endsAt: "09:00", venue: "Hall A" }],
      { sessionDate: "2026-12-15", startsAt: "08:15", endsAt: "08:45", venue: "hall a" },
    );
    assert.match(venue ?? "", /venue/i);
    const parsed = parseRosterRows([
      ["S/NO", "A/NO", "RANK", "FIRST NAME", "MIDDLE NAME", "SURNAME", "APPOINTMENT", "C/NO", "TRADE", "ELIMU", "M/S", "UNIT", "REMARKS"],
      ["1", "P 1", "Maj", "Asha", "", "Juma", "Mkufunzi Gunnery", "100", "Arty", "Form VI", "M", "SOFA", ""],
      ["", "", "RANK", "IDADI", "", "", "", "", "", "", "", "", ""],
    ]);
    assert.equal(parsed.people.length, 1);
    assert.equal(parsed.skipped, 1);
    assert.equal(isInstructorAppointment(parsed.people[0].appointment), true);
  });

  it("pages the registry and flags duplicate imports", () => {
    const rows: RegistryRow[] = NOMINAL_ROLL.slice(0, 12).map((person, index) => ({
      id: index + 1,
      personnelId: index + 1,
      armyNumber: person.ano,
      computerNumber: person.computerNumber,
      rank: person.rank,
      name: `${person.firstName} ${person.surname}`,
      appointment: person.appointment,
      trade: person.trade,
      education: person.education,
      qualification: person.education,
      unit: person.unit,
      isActive: true,
      availability: "available",
      teaching: false,
      status: "active",
      photoPath: null,
      category: "",
      specializations: "",
      dateAdded: "2026-12-01",
    }));
    const page = filterRegistry(rows, { page: 2, pageSize: 10, sort: "name" });
    assert.equal(page.total, 12);
    assert.equal(page.rows.length, 2);
    assert.equal(page.page, 2);
    const preview = previewPeople(
      [NOMINAL_ROLL[0], { ...NOMINAL_ROLL[1], computerNumber: "" }],
      new Set([NOMINAL_ROLL[0].ano.replace(/\s+/g, "").toUpperCase()]),
    );
    assert.equal(preview.duplicates.length, 1);
    assert.equal(preview.missingComputerNumber.length, 1);
    assert.equal(preview.newInstructors, 0);
  });

  it("finds other personnel by name or army number without listing instructors", () => {
    const others = NOMINAL_ROLL.filter((person) => !isInstructorAppointment(person.appointment)).map((person, index) => ({
      id: index + 1,
      armyNumber: person.ano,
      computerNumber: person.computerNumber,
      rank: person.rank,
      name: `${person.firstName} ${person.middleName} ${person.surname}`.replace(/\s+/g, " ").trim(),
      appointment: person.appointment,
      trade: person.trade,
      education: person.education,
      unit: person.unit,
      remarks: person.remarks,
    }));
    const masangura = filterPersonnel(others, { q: "Masangura", pageSize: 10 });
    assert.equal(masangura.total, 1);
    assert.equal(masangura.rows[0]?.armyNumber, "P 8582");
    const compactArmy = filterPersonnel(others, { q: "P8582", pageSize: 10 });
    assert.equal(compactArmy.rows[0]?.armyNumber, "P 8582");
    assert.equal(others.some((person) => /mkufunzi/i.test(person.appointment)), false);
  });

  it("labels marital status from the nominal-roll codes", () => {
    assert.equal(maritalStatusLabel("M"), "Married");
    assert.equal(maritalStatusLabel("S"), "Single");
  });

  it("writes the profile heading as army number, rank, and capitalised name", () => {
    assert.equal(
      personnelHeading({ armyNumber: "P 13387", rank: "Capt", name: "Kilasa Emmanuel Petro" }),
      "P 13387 Capt KILASA EMMANUEL PETRO",
    );
  });

  it("maps the old active and leave flags onto the four statuses", () => {
    assert.equal(statusFromLegacy(true, "available"), "active");
    assert.equal(statusFromLegacy(true, "on_leave"), "temporarily_unavailable");
    assert.equal(statusFromLegacy(false, "available"), "retired");
  });

  it("maps workbook columns that use the nominal-roll names", () => {
    const detected = detectRosterHeaders([
      ["Army Number", "Rank", "First Name", "Surname", "C/NO"],
    ]);
    assert.equal(detected?.mapping.ano, 0);
    assert.equal(detected?.mapping.computerNumber, 4);
  });
});
