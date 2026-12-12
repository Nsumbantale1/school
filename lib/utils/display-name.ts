/**
 * Course name order:
 * - Officer courses (FAOC / FAOAC, OBGC, ROGC, BCC, ROPOC, RSOC): INITIALS SURNAME
 *   e.g. "Kilasa Emmanuel Petro" → "KE PETRO"
 * - Soldier courses (Master Gunnery and every level course, and any other
 *   non-officer course): SURNAME INITIALS
 *   e.g. "Michael Andrew Mwakyoma" → "MWAKYOMA MA"
 *
 * Already-abbreviated forms ("KE PETRO" or "PETRO KE") are recognised either way.
 */

export type NameOrder = "initials-first" | "surname-first";

const OFFICER_CODES = new Set([
  "FAOC",
  "FAOC1",
  "FAOAC",
  "OBGC",
  "ROGC",
  "ROG",
  "RO0G2025",
  "ROOG25",
  "ROOG2025",
  "BCC",
  "ROPOC",
  "RSOC",
  "OBATC",
  "OBATIC",
]);

export function isOfficerCourse(
  courseCode?: string | null,
  courseName?: string | null
): boolean {
  const code = (courseCode ?? "").trim().toUpperCase();
  if (OFFICER_CODES.has(code)) return true;

  const blob = `${code} ${courseName ?? ""}`.toUpperCase();
  if (/\bOFFICER/.test(blob)) return true;
  if (/\bFAOAC\b|\bFAOC\b/.test(blob)) return true;
  if (/\bOBGC\b/.test(blob)) return true;
  if (/\bROPOC\b/.test(blob)) return true;
  if (/\bRSOC\b/.test(blob)) return true;
  if (/\bBCC\b/.test(blob)) return true;
  if (/\bROGC\b|\bROG\b|RO0G|ROOG/.test(blob)) return true;
  if (/\bOBATC\b|\bOBATIC\b/.test(blob)) return true;
  return false;
}

/** Commissioned ranks. These names are always written initials then surname. */
export function isOfficerRank(rank?: string | null): boolean {
  const compact = (rank ?? "")
    .trim()
    .toUpperCase()
    .replace(/\./g, "")
    .replace(/\s+/g, "");
  return (
    compact === "2LT" ||
    compact === "LT" ||
    compact === "CAPT" ||
    compact === "CAPTAIN" ||
    compact === "A/CAPT" ||
    compact === "MAJ" ||
    compact === "MAJOR" ||
    compact === "LTCOL" ||
    compact === "COL" ||
    compact === "COLONEL" ||
    compact === "BRIG" ||
    compact === "BRIGADIER" ||
    compact === "MAJGEN" ||
    compact === "LTGEN" ||
    compact === "GEN"
  );
}

export function nameOrderForCourse(
  courseCode?: string | null,
  courseName?: string | null
): NameOrder {
  if (!courseCode?.trim() && !courseName?.trim()) return "initials-first";
  return isOfficerCourse(courseCode, courseName)
    ? "initials-first"
    : "surname-first";
}

/**
 * Officers are always initials-then-surname.
 * Otherwise, initials-first only when every known course is an officer course.
 */
export function nameOrderForCourses(
  courses: Array<{ courseCode?: string | null; courseName?: string | null }>,
  rank?: string | null
): NameOrder {
  if (isOfficerRank(rank)) return "initials-first";
  if (courses.length === 0) return "initials-first";
  return courses.every((course) =>
    isOfficerCourse(course.courseCode, course.courseName)
  )
    ? "initials-first"
    : "surname-first";
}

function isInitialsToken(token: string): boolean {
  if (token.includes("-")) return false;
  const letters = token.replace(/\./g, "");
  return /^[A-Za-z]{1,3}$/.test(letters);
}

function compactInitials(token: string): string {
  return token.replace(/\./g, "").toUpperCase();
}

function splitIdentity(name: string): { initials: string; surname: string } {
  const parts = name.trim().replace(/\s+/g, " ").split(" ").filter(Boolean);
  if (parts.length === 0) return { initials: "", surname: "" };
  if (parts.length === 1) return { initials: "", surname: parts[0].toUpperCase() };

  const firstIsInitials = isInitialsToken(parts[0]);
  const lastIsInitials = isInitialsToken(parts[parts.length - 1]);

  if (parts.length === 2 && firstIsInitials && !lastIsInitials) {
    return {
      initials: compactInitials(parts[0]),
      surname: parts[1].toUpperCase(),
    };
  }

  if (lastIsInitials && !firstIsInitials) {
    return {
      initials: compactInitials(parts[parts.length - 1]),
      surname: parts.slice(0, -1).join(" ").toUpperCase(),
    };
  }

  if (parts.length === 2) {
    return {
      initials: parts[0][0]?.toUpperCase() ?? "",
      surname: parts[1].toUpperCase(),
    };
  }

  if (firstIsInitials) {
    return {
      initials: compactInitials(parts[0]),
      surname: parts.slice(1).join(" ").toUpperCase(),
    };
  }

  const surname = parts[parts.length - 1].toUpperCase();
  const initials = parts
    .slice(0, -1)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
  return { initials, surname };
}

function resolveOrder(
  courseOrOrder?: string | NameOrder | null,
  courseName?: string | null
): NameOrder {
  if (courseOrOrder === "initials-first" || courseOrOrder === "surname-first") {
    return courseOrOrder;
  }
  if (!courseOrOrder && !courseName) return "initials-first";
  return nameOrderForCourse(courseOrOrder, courseName);
}

export function displayName(
  name: string | null | undefined,
  courseOrOrder?: string | NameOrder | null,
  courseName?: string | null,
  rank?: string | null
): string {
  if (name == null || String(name).trim() === "") return "—";

  const { initials, surname } = splitIdentity(String(name));
  if (!surname && !initials) return "—";
  if (!initials) return surname;
  if (!surname) return initials;

  const order = isOfficerRank(rank)
    ? "initials-first"
    : resolveOrder(courseOrOrder, courseName);
  return order === "surname-first"
    ? `${surname} ${initials}`
    : `${initials} ${surname}`;
}

function compactArmy(value: string): string {
  return value.toLowerCase().replace(/\s+/g, "");
}

/** Full name, both short forms, and the army number with spaces removed. */
export function studentSearchBlob(
  fullName: string,
  armyNumber?: string | null,
  extra?: string | null
): string {
  return [
    fullName,
    displayName(fullName, "initials-first"),
    displayName(fullName, "surname-first"),
    armyNumber ?? "",
    compactArmy(armyNumber ?? ""),
    extra ?? "",
  ].join(" ");
}

/**
 * Match a search box against the stored name and the short form shown in
 * lists ("ERICK MELEKI PETER" is shown as "EM PETER").
 */
export function nameMatchesQuery(
  fullName: string,
  query: string,
  armyNumber?: string | null
): boolean {
  const q = query.trim().toLowerCase().replace(/\s+/g, " ");
  if (!q) return false;

  if (armyNumber) {
    const army = armyNumber.toLowerCase();
    if (army.includes(q) || compactArmy(army).includes(compactArmy(q))) {
      return true;
    }
  }

  const forms = [
    fullName.toLowerCase().replace(/\s+/g, " "),
    displayName(fullName, "initials-first").toLowerCase(),
    displayName(fullName, "surname-first").toLowerCase(),
  ];
  if (forms.some((form) => form.includes(q))) return true;

  const tokens = q.split(" ").filter(Boolean);
  return forms.some((form) => {
    const words = form.split(" ").filter(Boolean);
    return tokens.every((token) =>
      words.some((word) => word === token || word.startsWith(token))
    );
  });
}
