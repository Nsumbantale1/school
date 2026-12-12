import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { SEED } from "../lib/instructors/seed";
import {
  countBy,
  matchesQuery,
  prepareInstructor,
  validateInstructor,
  visibleRecords,
} from "../lib/instructors/roster";
import type { Instructor } from "../lib/instructors/types";

describe("instructor nominal roll", () => {
  it("keeps the 442 personnel rows and the sheet rank totals", () => {
    assert.equal(SEED.length, 442);
    assert.equal(new Set(SEED.map((record) => record.id)).size, 442);
    assert.equal(
      SEED.every((record) => record.source === "seed" && record.archived === false),
      true,
    );
    assert.equal(
      SEED.every(
        (record) =>
          record.firstName && record.surname && record.rank && record.ano && record.unit,
      ),
      true,
    );
    assert.deepEqual(countBy(SEED, "rank"), [
      { value: "Brig Gen", count: 2 },
      { value: "Col", count: 2 },
      { value: "Lt Col", count: 3 },
      { value: "Maj", count: 25 },
      { value: "Capt", count: 50 },
      { value: "Lt", count: 13 },
      { value: "WOII", count: 7 },
      { value: "Ssgt", count: 46 },
      { value: "Sgt", count: 80 },
      { value: "Cpl", count: 95 },
      { value: "Pte", count: 119 },
    ]);
    assert.equal(
      SEED.some((record) => record.rank === "sgt"),
      false,
    );
  });

  it("does not carry a computer number", () => {
    const seedPath = path.join(process.cwd(), "lib/instructors/seed.ts");
    const source = readFileSync(seedPath, "utf8");
    assert.equal(/cno|C\/NO/i.test(source), false);
    for (const record of SEED) {
      assert.equal(Object.hasOwn(record, "cno"), false);
    }
    const person = SEED.find((record) => record.ano === "P 8582");
    assert.ok(person);
    assert.equal(matchesQuery(person, "3179"), false);
    assert.equal(matchesQuery(person, "MMJ"), false);
  });

  it("searches name, rank, appointment, trade, unit, and education", () => {
    const person = SEED[0];
    assert.equal(matchesQuery(person, "Masangura"), true);
    assert.equal(matchesQuery(person, "Brig Gen"), true);
    assert.equal(matchesQuery(person, "FIB"), true);
    assert.equal(matchesQuery(person, "Arty"), true);
    assert.equal(matchesQuery(person, "SOFA"), true);
    assert.equal(matchesQuery(person, "Conflict"), true);
    assert.equal(matchesQuery(person, person.ano), true);

    const ngarale = SEED.find(
      (record) => record.surname.includes("\u2019") && record.surname.includes("arale"),
    );
    assert.ok(ngarale);
    assert.equal(matchesQuery(ngarale, "Ngarale"), true);
    assert.equal(matchesQuery(ngarale, "Ng'arale"), true);
  });

  it("filters by unit and education and hides archived records", () => {
    const archived: Instructor = { ...SEED[0], archived: true };
    const view = [archived, ...SEED.slice(1, 4)];
    assert.equal(
      visibleRecords(view, { query: "", showArchived: false }).length,
      3,
    );
    assert.equal(
      visibleRecords(view, { query: "", showArchived: true }).length,
      4,
    );
    assert.equal(
      visibleRecords(SEED, {
        query: "",
        showArchived: false,
        education: "Form VI",
      }).every((record) => record.education === "Form VI"),
      true,
    );
    assert.equal(
      visibleRecords(SEED, {
        query: "Masangura",
        showArchived: false,
        unit: "SOFA",
        rank: "Brig Gen",
      }).length,
      1,
    );
  });

  it("lists people without a chip grid", () => {
    const rosterPath = path.join(
      process.cwd(),
      "app/(dashboard)/instructors/_components/instructors-roster.tsx",
    );
    const source = readFileSync(rosterPath, "utf8");
    assert.equal(/C\/NO|cno/i.test(source), false);
    assert.equal(source.includes("rounded-full"), false);
    assert.equal(source.includes("countBy"), false);
    assert.match(source, /Rank/);
    assert.match(source, /Name/);
    assert.match(source, /Appointment/);
    assert.match(source, /Unit/);
  });

  it("rejects a duplicate army number and canonicalizes rank", () => {
    const draft = prepareInstructor({
      ...SEED[1],
      id: "added:new",
      rank: "  sgt ",
      source: "added",
    });
    assert.equal(draft.rank, "Sgt");
    assert.match(
      validateInstructor(prepareInstructor({ ...SEED[1], ano: "p8582" }), SEED) ?? "",
      /army number/i,
    );
    assert.match(
      validateInstructor(prepareInstructor({ ...SEED[1], rank: "" }), SEED) ?? "",
      /Rank/,
    );
  });
});
