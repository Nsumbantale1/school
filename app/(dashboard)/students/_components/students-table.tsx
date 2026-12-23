"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { DataTable, type Column } from "@/components/data-table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { X } from "lucide-react";
import { studentPath } from "@/lib/utils";
import { displayName, type NameOrder } from "@/lib/utils/display-name";

interface StudentRow {
  armyNumber: string;
  fullName: string;
  rank: string;
  gender: string;
  unit: string | null;
  phone: string | null;
  photoPath?: string | null;
  isActive: boolean;
  nameOrder?: NameOrder;
}

interface CourseOption {
  courseId: number;
  courseCode: string;
  courseName: string;
}

interface IntakeOption {
  intakeId: number;
  intakeNumber: string;
  courseId: number;
}

const ALL = "__all__";

const columns: Column<StudentRow>[] = [
  {
    key: "photoPath",
    header: "",
    cell: (row) =>
      row.photoPath ? (
        <img
          src={row.photoPath}
          alt=""
          className="h-9 w-8 rounded object-cover border"
        />
      ) : (
        <div className="h-9 w-8 rounded border bg-muted" />
      ),
  },
  {
    key: "armyNumber",
    header: "Army Number",
    cell: (row) => <span className="font-mono text-sm">{row.armyNumber}</span>,
    sortable: true,
  },
  {
    key: "rank",
    header: "Rank",
    cell: (row) => row.rank,
    sortable: true,
  },
  {
    key: "fullName",
    header: "Full Name",
    cell: (row) => (
      <span className="tracking-wide">
        {displayName(row.fullName, row.nameOrder, null, row.rank)}
      </span>
    ),
    sortable: true,
  },
  {
    key: "gender",
    header: "Gender",
    cell: (row) => <span className="capitalize">{row.gender}</span>,
  },
  {
    key: "unit",
    header: "Unit",
    cell: (row) => row.unit ?? "—",
  },
  {
    key: "phone",
    header: "Phone",
    cell: (row) => row.phone ?? "—",
  },
];

export function StudentsTable({
  data,
  courses,
  intakes,
  ranks,
  units,
  filters,
}: {
  data: StudentRow[];
  courses: CourseOption[];
  intakes: IntakeOption[];
  ranks: string[];
  units: string[];
  filters: {
    q: string;
    gender: string;
    rank: string;
    unit: string;
    course: string;
    intake: string;
    all: string;
  };
}) {
  const router = useRouter();
  const gender = filters.gender || ALL;
  const rank = filters.rank || ALL;
  const unit = filters.unit || ALL;
  const courseId = filters.course || ALL;
  const intakeId = filters.intake || ALL;

  function go(patch: Record<string, string>) {
    const next = new URLSearchParams();
    const merged = { ...filters, ...patch, page: "1" };
    for (const [key, value] of Object.entries(merged)) {
      if (value && value !== ALL) next.set(key, value);
    }
    const query = next.toString();
    router.push(query ? `/students?${query}` : "/students");
  }

  const intakesForCourse = React.useMemo(
    () =>
      courseId === ALL
        ? intakes
        : intakes.filter((i) => i.courseId === Number(courseId)),
    [intakes, courseId],
  );

  const genders = ["male", "female"];

  const hasFilter =
    gender !== ALL ||
    rank !== ALL ||
    unit !== ALL ||
    courseId !== ALL ||
    intakeId !== ALL ||
    filters.q !== "";

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Select value={gender} onValueChange={(value) => go({ gender: value })}>
          <SelectTrigger className="w-[150px]">
            <SelectValue placeholder="Gender" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>All genders</SelectItem>
            {genders.map((g) => (
              <SelectItem key={g} value={g} className="capitalize">
                {g}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={rank} onValueChange={(value) => go({ rank: value })}>
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="Rank" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>All ranks</SelectItem>
            {ranks.map((r) => (
              <SelectItem key={r} value={r}>
                {r}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={unit} onValueChange={(value) => go({ unit: value })}>
          <SelectTrigger className="w-[200px]">
            <SelectValue placeholder="Unit" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>All units</SelectItem>
            {units.map((u) => (
              <SelectItem key={u} value={u}>
                {u}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={courseId} onValueChange={(value) => go({ course: value, intake: ALL })}>
          <SelectTrigger className="w-[220px]">
            <SelectValue placeholder="Course" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>All courses</SelectItem>
            {courses.map((c) => (
              <SelectItem key={c.courseId} value={String(c.courseId)}>
                {c.courseCode} — {c.courseName}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={intakeId} onValueChange={(value) => go({ intake: value })}>
          <SelectTrigger className="w-[200px]">
            <SelectValue placeholder="Intake" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>All intakes</SelectItem>
            {intakesForCourse.map((i) => (
              <SelectItem key={i.intakeId} value={String(i.intakeId)}>
                {i.intakeNumber}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {hasFilter && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => router.push("/students")}
          >
            <X className="mr-1 h-3 w-3" />
            Clear
          </Button>
        )}
      </div>

      <form
        className="flex max-w-lg gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          go({ q: String(form.get("q") ?? "") });
        }}
      >
        <input
          name="q"
          defaultValue={filters.q}
          placeholder="Search name, army number, rank, or unit (e.g. SOFA)..."
          className="border-input bg-background h-9 w-full rounded-md border px-3 text-sm"
        />
        <Button type="submit" size="sm">Search</Button>
      </form>

      <DataTable
        columns={columns}
        data={data}
        hideSearch
        getRowKey={(row) => row.armyNumber}
        onRowClick={(row) => router.push(studentPath(row.armyNumber))}
      />
    </div>
  );
}
