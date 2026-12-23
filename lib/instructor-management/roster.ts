export type NominalPerson = {
  sno: string;
  ano: string;
  rank: string;
  firstName: string;
  middleName: string;
  surname: string;
  appointment: string;
  computerNumber: string;
  trade: string;
  education: string;
  maritalStatus: string;
  unit: string;
  remarks: string;
};

export type Availability = "available" | "on_leave";

export const INSTRUCTOR_STATUSES = [
  "active",
  "temporarily_unavailable",
  "transferred",
  "retired",
] as const;

export type InstructorStatus = (typeof INSTRUCTOR_STATUSES)[number];

export const STATUS_LABEL: Record<InstructorStatus, string> = {
  active: "ACTIVE",
  temporarily_unavailable: "TEMPORARILY UNAVAILABLE",
  transferred: "TRANSFERRED",
  retired: "RETIRED",
};

export function isInstructorStatus(value: string): value is InstructorStatus {
  return (INSTRUCTOR_STATUSES as readonly string[]).includes(value);
}

export function statusFromLegacy(isActive: boolean, availability: string): InstructorStatus {
  if (!isActive) return "retired";
  if (availability === "on_leave") return "temporarily_unavailable";
  return "active";
}

export function statusIsServing(status: InstructorStatus): boolean {
  return status === "active" || status === "temporarily_unavailable";
}

export function parseStatusLabel(label: string): InstructorStatus | null {
  const match = INSTRUCTOR_STATUSES.find((status) => STATUS_LABEL[status] === label || status === label);
  return match ?? null;
}

export const SENIOR_RANKS = ["Brig Gen", "Col", "Lt Col", "Maj"] as const;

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

const KNOWN_RANKS = new Set(Object.keys(RANK_CANON));

export function collapse(value: string): string {
  return value.trim().replace(/\s+/g, " ");
}

export function canonRank(rank: string): string {
  const key = collapse(rank).toLowerCase();
  return RANK_CANON[key] ?? collapse(rank);
}

export function isKnownRank(rank: string): boolean {
  return KNOWN_RANKS.has(collapse(rank).toLowerCase());
}

export function isSeniorRank(rank: string): boolean {
  return (SENIOR_RANKS as readonly string[]).includes(canonRank(rank));
}

export function rankIndex(rank: string): number {
  const index = RANK_ORDER.indexOf(canonRank(rank));
  return index === -1 ? RANK_ORDER.length : index;
}

/** Mkufunzi is the sheet's own word for an instructor. Other appointments stay personnel only. */
export function isInstructorAppointment(appointment: string): boolean {
  return /mkufunzi/i.test(appointment);
}

export function fullName(person: Pick<NominalPerson, "firstName" | "middleName" | "surname">): string {
  return [person.firstName, person.middleName, person.surname]
    .map((part) => part.trim())
    .filter(Boolean)
    .join(" ");
}

export function anoKey(ano: string): string {
  return ano.replace(/\s+/g, "").toUpperCase();
}

export function preparePerson(person: NominalPerson): NominalPerson {
  return {
    sno: collapse(person.sno),
    ano: collapse(person.ano),
    rank: canonRank(person.rank),
    firstName: collapse(person.firstName),
    middleName: collapse(person.middleName),
    surname: collapse(person.surname),
    appointment: collapse(person.appointment),
    computerNumber: collapse(person.computerNumber),
    trade: collapse(person.trade),
    education: collapse(person.education),
    maritalStatus: collapse(person.maritalStatus).toUpperCase(),
    unit: collapse(person.unit),
    remarks: person.remarks.trim().replace(/[ \t]+/g, " "),
  };
}

export function validatePerson(person: NominalPerson, existingKeys: Set<string>, exceptKey?: string): string | null {
  if (!person.sno.trim()) return "S/NO is required.";
  if (!person.ano.trim()) return "Army number is required.";
  if (!person.rank.trim()) return "Rank is required.";
  if (!person.firstName.trim()) return "First name is required.";
  if (!person.surname.trim()) return "Surname is required.";
  if (!person.computerNumber.trim()) return "C/NO is required.";
  const key = anoKey(person.ano);
  if (key !== exceptKey && existingKeys.has(key)) {
    return "This army number is already on the nominal roll.";
  }
  return null;
}

export type InstructorFact = {
  status: InstructorStatus;
  rank: string;
};

export type InstructorStats = {
  total: number;
  active: number;
  temporarilyUnavailable: number;
  transferred: number;
  retired: number;
  senior: number;
};

export function instructorStats(rows: InstructorFact[]): InstructorStats {
  const active = rows.filter((row) => row.status === "active");
  return {
    total: rows.length,
    active: active.length,
    temporarilyUnavailable: rows.filter((row) => row.status === "temporarily_unavailable").length,
    transferred: rows.filter((row) => row.status === "transferred").length,
    retired: rows.filter((row) => row.status === "retired").length,
    senior: active.filter((row) => isSeniorRank(row.rank)).length,
  };
}

export function countGroups(
  rows: { value: string; active: boolean }[],
): { value: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const row of rows) {
    if (!row.active) continue;
    const value = row.value.trim() || "—";
    counts.set(value, (counts.get(value) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([value, count]) => ({ value, count }))
    .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value));
}

export function countByRank(rows: { rank: string; active: boolean }[]): { value: string; count: number }[] {
  return countGroups(rows.map((row) => ({ value: row.rank, active: row.active }))).sort(
    (a, b) => rankIndex(a.value) - rankIndex(b.value) || a.value.localeCompare(b.value),
  );
}

const SHEET_HEADERS = [
  "S/NO",
  "A/NO",
  "RANK",
  "FIRST NAME",
  "MIDDLE NAME",
  "SURNAME",
  "APPOINTMENT",
  "C/NO",
  "TRADE",
  "ELIMU",
  "M/S",
  "UNIT",
  "REMARKS",
] as const;

export type ParsedRoster = {
  people: NominalPerson[];
  skipped: number;
  missingComputerNumber: number;
};

export const ROSTER_FIELDS = [
  "sno",
  "ano",
  "rank",
  "firstName",
  "middleName",
  "surname",
  "appointment",
  "computerNumber",
  "trade",
  "education",
  "maritalStatus",
  "unit",
  "remarks",
] as const;

export type RosterField = (typeof ROSTER_FIELDS)[number];
export type ColumnMapping = Partial<Record<RosterField, number>>;

const HEADER_ALIASES: Record<RosterField, string[]> = {
  sno: ["S/NO", "SNO", "SN"],
  ano: ["A/NO", "ANO", "ARMY NUMBER", "ARMY NO"],
  rank: ["RANK"],
  firstName: ["FIRST NAME", "FIRSTNAME"],
  middleName: ["MIDDLE NAME", "MIDDLENAME"],
  surname: ["SURNAME", "LAST NAME"],
  appointment: ["APPOINTMENT"],
  computerNumber: ["C/NO", "CNO", "COMPUTER NUMBER"],
  trade: ["TRADE"],
  education: ["ELIMU", "EDUCATION"],
  maritalStatus: ["M/S", "MS", "MARITAL STATUS"],
  unit: ["UNIT"],
  remarks: ["REMARKS"],
};

export function detectRosterHeaders(rows: unknown[][]): { headerAt: number; headers: string[]; mapping: ColumnMapping } | null {
  for (let index = 0; index < Math.min(rows.length, 30); index += 1) {
    const headers = (rows[index] ?? []).map((cell) => collapse(String(cell ?? "")));
    if (headers.every((cell) => cell === "")) continue;
    const mapping: ColumnMapping = {};
    headers.forEach((header, column) => {
      const key = header.toUpperCase();
      for (const field of ROSTER_FIELDS) {
        if (mapping[field] == null && HEADER_ALIASES[field].includes(key)) mapping[field] = column;
      }
    });
    if (mapping.ano != null && mapping.rank != null && mapping.surname != null) {
      return { headerAt: index, headers, mapping };
    }
  }
  return null;
}

export function parseRosterRowsWithMapping(rows: unknown[][], mapping: ColumnMapping, headerAt: number): ParsedRoster {
  const people: NominalPerson[] = [];
  let skipped = 0;
  let missingComputerNumber = 0;
  const read = (row: unknown[], field: RosterField) => {
    const index = mapping[field];
    if (index == null) return "";
    const value = row[index];
    if (typeof value === "number" && Number.isFinite(value)) return String(value);
    return collapse(String(value ?? ""));
  };
  for (const row of rows.slice(headerAt + 1)) {
    const rank = read(row, "rank");
    if (!isKnownRank(rank)) {
      if (row.some((cell) => collapse(String(cell ?? "")) !== "")) skipped += 1;
      continue;
    }
    const person = preparePerson({
      sno: read(row, "sno"),
      ano: read(row, "ano"),
      rank,
      firstName: read(row, "firstName"),
      middleName: read(row, "middleName"),
      surname: read(row, "surname"),
      appointment: read(row, "appointment"),
      computerNumber: read(row, "computerNumber"),
      trade: read(row, "trade"),
      education: read(row, "education"),
      maritalStatus: read(row, "maritalStatus"),
      unit: read(row, "unit"),
      remarks: read(row, "remarks"),
    });
    if (!person.ano || !person.firstName || !person.surname) {
      skipped += 1;
      continue;
    }
    if (!person.computerNumber) missingComputerNumber += 1;
    people.push(person);
  }
  return { people, skipped, missingComputerNumber };
}

function headerIndex(header: string[]): number {
  const normalized = header.map((cell) => collapse(String(cell ?? "")).toUpperCase());
  return SHEET_HEADERS.every((label, index) => normalized[index] === label) ? 0 : -1;
}

export function parseRosterRows(rows: unknown[][]): ParsedRoster {
  const detected = detectRosterHeaders(rows);
  if (!detected) {
    return { people: [], skipped: rows.length, missingComputerNumber: 0 };
  }
  if (headerIndex(detected.headers) === 0 || detected.mapping.ano != null) {
    return parseRosterRowsWithMapping(rows, detected.mapping, detected.headerAt);
  }
  let headerAt = -1;
  for (let index = 0; index < Math.min(rows.length, 30); index += 1) {
    if (headerIndex((rows[index] ?? []).map((cell) => String(cell ?? ""))) === 0) {
      headerAt = index;
      break;
    }
  }
  if (headerAt === -1) {
    return { people: [], skipped: rows.length, missingComputerNumber: 0 };
  }

  const people: NominalPerson[] = [];
  let skipped = 0;
  let missingComputerNumber = 0;
  for (const row of rows.slice(headerAt + 1)) {
    const read = (index: number) => {
      const value = row[index];
      if (typeof value === "number" && Number.isFinite(value)) return String(value);
      return collapse(String(value ?? ""));
    };
    const rank = read(2);
    if (!isKnownRank(rank)) {
      if (row.some((cell) => collapse(String(cell ?? "")) !== "")) skipped += 1;
      continue;
    }
    const person = preparePerson({
      sno: read(0),
      ano: read(1),
      rank,
      firstName: read(3),
      middleName: read(4),
      surname: read(5),
      appointment: read(6),
      computerNumber: read(7),
      trade: read(8),
      education: read(9),
      maritalStatus: read(10),
      unit: read(11),
      remarks: read(12),
    });
    if (!person.ano || !person.firstName || !person.surname) {
      skipped += 1;
      continue;
    }
    if (!person.computerNumber) missingComputerNumber += 1;
    people.push(person);
  }
  return { people, skipped, missingComputerNumber };
}

export type TimeRange = { startsAt: string; endsAt: string };

export function normalizeTime(value: string): string {
  const parts = value.trim().split(":");
  if (parts.length < 2) return value.trim();
  const hours = parts[0].padStart(2, "0");
  const minutes = parts[1].padStart(2, "0");
  const seconds = (parts[2] ?? "00").slice(0, 2).padStart(2, "0");
  return `${hours}:${minutes}:${seconds}`;
}

export function timesOverlap(a: TimeRange, b: TimeRange): boolean {
  const aStart = normalizeTime(a.startsAt);
  const aEnd = normalizeTime(a.endsAt);
  const bStart = normalizeTime(b.startsAt);
  const bEnd = normalizeTime(b.endsAt);
  return aStart < bEnd && bStart < aEnd;
}

export function slotConflict(
  ownSlots: { sessionDate: string; startsAt: string; endsAt: string }[],
  venueSlots: { sessionDate: string; startsAt: string; endsAt: string; venue: string }[],
  next: { sessionDate: string; startsAt: string; endsAt: string; venue: string },
): string | null {
  if (!next.sessionDate || !next.startsAt || !next.endsAt) return "Date and times are required.";
  if (normalizeTime(next.startsAt) >= normalizeTime(next.endsAt)) {
    return "The end time must be after the start time.";
  }
  for (const slot of ownSlots) {
    if (slot.sessionDate !== next.sessionDate) continue;
    if (timesOverlap(slot, next)) return "This instructor already has a lesson at that time.";
  }
  const venue = next.venue.trim().toLowerCase();
  if (venue) {
    for (const slot of venueSlots) {
      if (slot.sessionDate !== next.sessionDate) continue;
      if (slot.venue.trim().toLowerCase() !== venue) continue;
      if (timesOverlap(slot, next)) return "That venue is already in use at that time.";
    }
  }
  return null;
}

export type RegistryRow = {
  id: number;
  personnelId: number;
  armyNumber: string;
  computerNumber: string;
  rank: string;
  name: string;
  appointment: string;
  trade: string;
  education: string;
  qualification: string;
  unit: string;
  isActive: boolean;
  availability: Availability;
  teaching: boolean;
  status: InstructorStatus;
  photoPath: string | null;
  category: string;
  specializations: string;
  dateAdded: string;
};

export type RegistrySort = "army" | "rank" | "name" | "appointment" | "trade" | "status";

export type PersonnelRow = {
  id: number;
  armyNumber: string;
  computerNumber: string;
  rank: string;
  name: string;
  appointment: string;
  trade: string;
  education: string;
  unit: string;
  remarks: string;
};

export function registryStatus(row: Pick<RegistryRow, "status">): string {
  return STATUS_LABEL[row.status];
}

export function maritalStatusLabel(value: string): string {
  const code = value.trim().toUpperCase();
  if (code === "M") return "Married";
  if (code === "S") return "Single";
  return value.trim();
}

/** Header line: army number, rank, then the full name in capitals. */
export function personnelHeading(person: { armyNumber: string; rank: string; name: string }): string {
  return [person.armyNumber, person.rank, person.name.toUpperCase()]
    .map((part) => part.trim())
    .filter(Boolean)
    .join(" ");
}

function fold(value: string): string {
  return value
    .toLowerCase()
    .replace(/[’‘ʼ`']/g, "")
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function filterRegistry(
  rows: RegistryRow[],
  query: {
    q?: string;
    rank?: string;
    trade?: string;
    appointment?: string;
    specialization?: string;
    status?: string;
    sort?: RegistrySort;
    dir?: "asc" | "desc";
    page?: number;
    pageSize?: number;
  },
): { rows: RegistryRow[]; total: number; page: number; pageSize: number; pages: number } {
  const terms = fold(query.q ?? "").split(" ").filter(Boolean);
  const filtered = rows.filter((row) => {
    if (query.rank && row.rank !== query.rank) return false;
    if (query.trade && row.trade !== query.trade) return false;
    if (query.appointment && row.appointment !== query.appointment) return false;
    if (query.specialization && !row.specializations.split(", ").includes(query.specialization)) return false;
    if (query.status && registryStatus(row) !== query.status) return false;
    if (terms.length === 0) return true;
    const haystack = fold(
      [row.name, row.armyNumber, row.rank, row.appointment, row.trade, row.education, row.computerNumber, row.qualification, row.category, row.specializations].join(" "),
    );
    const compact = haystack.replace(/\s+/g, "");
    return terms.every((term) => haystack.includes(term) || compact.includes(term.replace(/\s+/g, "")));
  });
  const sort = query.sort ?? "rank";
  const dir = query.dir === "desc" ? -1 : 1;
  filtered.sort((a, b) => {
    let cmp = 0;
    if (sort === "rank") cmp = rankIndex(a.rank) - rankIndex(b.rank) || a.name.localeCompare(b.name);
    else if (sort === "army") cmp = anoKey(a.armyNumber).localeCompare(anoKey(b.armyNumber));
    else if (sort === "name") cmp = a.name.localeCompare(b.name);
    else if (sort === "appointment") cmp = a.appointment.localeCompare(b.appointment);
    else if (sort === "trade") cmp = a.trade.localeCompare(b.trade);
    else cmp = registryStatus(a).localeCompare(registryStatus(b)) || a.name.localeCompare(b.name);
    return cmp * dir;
  });
  const pageSize = Math.min(50, Math.max(1, query.pageSize ?? 10));
  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const page = Math.min(pages, Math.max(1, query.page ?? 1));
  const start = (page - 1) * pageSize;
  return {
    rows: filtered.slice(start, start + pageSize),
    total: filtered.length,
    page,
    pageSize,
    pages,
  };
}

export function filterPersonnel(
  rows: PersonnelRow[],
  query: {
    q?: string;
    rank?: string;
    trade?: string;
    appointment?: string;
    page?: number;
    pageSize?: number;
  },
): { rows: PersonnelRow[]; total: number; page: number; pageSize: number; pages: number } {
  const terms = fold(query.q ?? "").split(" ").filter(Boolean);
  const filtered = rows.filter((row) => {
    if (query.rank && row.rank !== query.rank) return false;
    if (query.trade && row.trade !== query.trade) return false;
    if (query.appointment && row.appointment !== query.appointment) return false;
    if (terms.length === 0) return true;
    const haystack = fold(
      [row.name, row.armyNumber, row.rank, row.appointment, row.trade, row.education, row.computerNumber, row.unit, row.remarks].join(" "),
    );
    return terms.every((term) => haystack.includes(term) || haystack.replace(/\s+/g, "").includes(term.replace(/\s+/g, "")));
  });
  filtered.sort((a, b) => rankIndex(a.rank) - rankIndex(b.rank) || a.name.localeCompare(b.name));
  const pageSize = Math.min(50, Math.max(1, query.pageSize ?? 10));
  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const page = Math.min(pages, Math.max(1, query.page ?? 1));
  const start = (page - 1) * pageSize;
  return {
    rows: filtered.slice(start, start + pageSize),
    total: filtered.length,
    page,
    pageSize,
    pages,
  };
}

export function previewPeople(people: NominalPerson[], existingKeys: Set<string>): {
  people: number;
  newPersonnel: number;
  newInstructors: number;
  duplicates: { ano: string; name: string }[];
  missingComputerNumber: { ano: string; name: string }[];
  skipped: number;
} {
  const seen = new Set<string>();
  const duplicates: { ano: string; name: string }[] = [];
  const missingComputerNumber: { ano: string; name: string }[] = [];
  let newPersonnel = 0;
  let newInstructors = 0;
  for (const person of people) {
    const key = anoKey(person.ano);
    if (!person.computerNumber.trim()) {
      missingComputerNumber.push({ ano: person.ano, name: fullName(person) });
      continue;
    }
    if (existingKeys.has(key) || seen.has(key)) {
      duplicates.push({ ano: person.ano, name: fullName(person) });
      continue;
    }
    seen.add(key);
    newPersonnel += 1;
    if (isInstructorAppointment(person.appointment)) newInstructors += 1;
  }
  return { people: people.length, newPersonnel, newInstructors, duplicates, missingComputerNumber, skipped: 0 };
}

export function minutesBetween(startsAt: string, endsAt: string): number {
  const [sh, sm] = normalizeTime(startsAt).split(":").map(Number);
  const [eh, em] = normalizeTime(endsAt).split(":").map(Number);
  if (![sh, sm, eh, em].every((part) => Number.isFinite(part))) return 0;
  return Math.max(0, eh * 60 + em - (sh * 60 + sm));
}

export function workloadHours(minutes: number): number {
  return Math.round((minutes / 60) * 10) / 10;
}
