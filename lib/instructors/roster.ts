import type {
  CountField,
  FilterField,
  Instructor,
  RosterFilters,
  SeedRow,
} from "./types";

const RANK_ORDER = [
  "Brig Gen",
  "Col",
  "Lt Col",
  "Maj",
  "Capt",
  "Lt",
  "WOII",
  "Ssgt",
  "Sgt",
  "Cpl",
  "Pte",
];

const RANK_CANON: Record<string, string> = {
  "brig gen": "Brig Gen",
  col: "Col",
  "lt col": "Lt Col",
  maj: "Maj",
  capt: "Capt",
  lt: "Lt",
  woii: "WOII",
  ssgt: "Ssgt",
  sgt: "Sgt",
  cpl: "Cpl",
  pte: "Pte",
};

const STRING_FIELDS = [
  "id",
  "sno",
  "ano",
  "rank",
  "firstName",
  "middleName",
  "surname",
  "appointment",
  "trade",
  "education",
  "maritalStatus",
  "unit",
  "remarks",
] as const satisfies readonly (keyof SeedRow)[];

export function fullName(
  record: Pick<Instructor, "firstName" | "middleName" | "surname">,
): string {
  return [record.firstName, record.middleName, record.surname]
    .map((part) => part.trim())
    .filter(Boolean)
    .join(" ");
}

export function fold(value: string): string {
  return value
    .toLowerCase()
    .replace(/[’‘ʼ`']/g, "")
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .replace(/\s+/g, " ")
    .trim();
}

function collapse(value: string): string {
  return value.trim().replace(/\s+/g, " ");
}

export function canonRank(rank: string): string {
  const key = collapse(rank).toLowerCase();
  return RANK_CANON[key] ?? collapse(rank);
}

export function anoKey(ano: string): string {
  return ano.replace(/\s+/g, "").toUpperCase();
}

export function instructorPath(id: string, suffix = ""): string {
  return `/instructors/${encodeURIComponent(id)}${suffix}`;
}

export function decodeInstructorId(param: string): string {
  try {
    return decodeURIComponent(param);
  } catch {
    return param;
  }
}

export function prepareInstructor(record: Instructor): Instructor {
  return {
    id: record.id,
    sno: collapse(record.sno),
    ano: collapse(record.ano),
    rank: canonRank(record.rank),
    firstName: collapse(record.firstName),
    middleName: collapse(record.middleName),
    surname: collapse(record.surname),
    appointment: collapse(record.appointment),
    trade: collapse(record.trade),
    education: collapse(record.education),
    maritalStatus: collapse(record.maritalStatus).toUpperCase(),
    unit: collapse(record.unit),
    remarks: record.remarks.trim().replace(/[ \t]+/g, " "),
    archived: record.archived,
    source: record.source,
  };
}

export function duplicateAno(
  records: Instructor[],
  ano: string,
  exceptId?: string,
): boolean {
  const key = anoKey(ano);
  if (!key) return false;
  return records.some(
    (record) => record.id !== exceptId && anoKey(record.ano) === key,
  );
}

export function validateInstructor(
  record: Instructor,
  existing: Instructor[],
): string | null {
  if (!record.sno.trim()) return "S/NO is required.";
  if (!record.rank.trim()) return "Rank is required.";
  if (!record.firstName.trim()) return "First name is required.";
  if (!record.surname.trim()) return "Surname is required.";
  if (duplicateAno(existing, record.ano, record.id)) {
    return "This army number is already on the roster.";
  }
  return null;
}

export function createId(): string {
  const uuid = globalThis.crypto?.randomUUID?.();
  if (uuid) return `added:${uuid}`;
  return `added:${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}

export function nextSno(records: Instructor[]): string {
  const max = records.reduce(
    (highest, record) => Math.max(highest, Number(record.sno) || 0),
    0,
  );
  return String(max + 1);
}

export function blankInstructor(sno: string): Instructor {
  return {
    id: "",
    sno,
    ano: "",
    rank: "",
    firstName: "",
    middleName: "",
    surname: "",
    appointment: "",
    trade: "",
    education: "",
    maritalStatus: "",
    unit: "SOFA",
    remarks: "",
    archived: false,
    source: "added",
  };
}

export function readInstructorFields(
  formData: FormData,
  id: string,
  source: Instructor["source"],
  archived: boolean,
): Instructor {
  const read = (key: (typeof STRING_FIELDS)[number]) => {
    const value = formData.get(key);
    return typeof value === "string" ? value : "";
  };
  return prepareInstructor({
    id,
    sno: read("sno"),
    ano: read("ano"),
    rank: read("rank"),
    firstName: read("firstName"),
    middleName: read("middleName"),
    surname: read("surname"),
    appointment: read("appointment"),
    trade: read("trade"),
    education: read("education"),
    maritalStatus: read("maritalStatus"),
    unit: read("unit"),
    remarks: read("remarks"),
    archived,
    source,
  });
}

function rankIndex(rank: string): number {
  const index = RANK_ORDER.indexOf(rank);
  return index === -1 ? RANK_ORDER.length : index;
}

export function countBy(
  records: Instructor[],
  field: CountField,
): { value: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const record of records) {
    if (record.archived) continue;
    const value = record[field].trim() || "—";
    counts.set(value, (counts.get(value) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([value, count]) => ({ value, count }))
    .sort((a, b) => {
      if (field === "rank") {
        const byRank = rankIndex(a.value) - rankIndex(b.value);
        if (byRank !== 0) return byRank;
      } else if (b.count !== a.count) {
        return b.count - a.count;
      }
      return a.value.localeCompare(b.value);
    });
}

export function uniqueValues(
  records: Instructor[],
  field: FilterField,
): string[] {
  const values = new Set<string>();
  for (const record of records) {
    const value = record[field].trim();
    if (value) values.add(value);
  }
  const list = [...values];
  if (field === "rank") {
    list.sort((a, b) => rankIndex(a) - rankIndex(b) || a.localeCompare(b));
  } else {
    list.sort((a, b) => a.localeCompare(b));
  }
  return list;
}

function searchableText(record: Instructor): string {
  return fold(
    [
      fullName(record),
      record.rank,
      record.appointment,
      record.trade,
      record.unit,
      record.education,
      record.ano,
    ].join(" "),
  );
}

export function matchesQuery(record: Instructor, query: string): boolean {
  const terms = fold(query).split(" ").filter(Boolean);
  if (terms.length === 0) return true;
  const haystack = searchableText(record);
  return terms.every((term) => haystack.includes(term));
}

function matchesField(value: string, filter?: string): boolean {
  if (!filter) return true;
  return (value.trim() || "—") === filter;
}

function compareSno(a: Instructor, b: Instructor): number {
  const aNumber = Number(a.sno);
  const bNumber = Number(b.sno);
  const aOk = Number.isFinite(aNumber) && a.sno.trim() !== "";
  const bOk = Number.isFinite(bNumber) && b.sno.trim() !== "";
  if (aOk && bOk && aNumber !== bNumber) return aNumber - bNumber;
  if (aOk !== bOk) return aOk ? -1 : 1;
  return fullName(a).localeCompare(fullName(b));
}

export function visibleRecords(
  records: Instructor[],
  filters: RosterFilters,
): Instructor[] {
  return records
    .filter((record) => {
      if (!filters.showArchived && record.archived) return false;
      if (!matchesField(record.rank, filters.rank)) return false;
      if (!matchesField(record.trade, filters.trade)) return false;
      if (!matchesField(record.appointment, filters.appointment)) return false;
      if (!matchesField(record.unit, filters.unit)) return false;
      if (!matchesField(record.education, filters.education)) return false;
      return matchesQuery(record, filters.query);
    })
    .sort((a, b) => {
      if (a.archived !== b.archived) return a.archived ? 1 : -1;
      return compareSno(a, b);
    });
}
