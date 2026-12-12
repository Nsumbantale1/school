/** A row from the December 2026 nominal roll. Computer numbers are not part of this record. */
export type SeedRow = {
  id: string;
  sno: string;
  ano: string;
  rank: string;
  firstName: string;
  middleName: string;
  surname: string;
  appointment: string;
  trade: string;
  education: string;
  maritalStatus: string;
  unit: string;
  remarks: string;
};

export type Instructor = SeedRow & {
  archived: boolean;
  source: "seed" | "added";
};

export type CountField = "rank" | "trade" | "appointment";

export type FilterField = CountField | "unit" | "education";

export type RosterFilters = {
  query: string;
  showArchived: boolean;
  rank?: string;
  trade?: string;
  appointment?: string;
  unit?: string;
  education?: string;
};
