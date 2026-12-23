"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { StatusBadge } from "@/components/status-badge";
import { GradeBadge } from "@/components/grade-badge";
import { PositionBadge } from "@/components/position-badge";
import { displayName } from "@/lib/utils/display-name";
import { DataTable, type Column } from "@/components/data-table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { X } from "lucide-react";

interface EnrollmentRow {
  enrollmentId: number;
  studentArmyNumber: string;
  fullName: string;
  rank: string;
  courseCode: string;
  courseName: string;
  intakeNumber: string;
  year: number;
  status: string;
  unit: string | null;
  averageMarks: string | null;
  grade: string | null;
  position: number | null;
}

const ALL = "__all__";

const SCORE_PRESETS: Array<{
  value: string;
  label: string;
  min?: number;
  max?: number;
  exclusiveMax?: boolean;
}> = [
  { value: ALL, label: "All scores" },
  { value: "below40", label: "Below 40%", max: 40, exclusiveMax: true },
  { value: "below55", label: "Below 55% (fail)", max: 55, exclusiveMax: true },
  { value: "below59", label: "Below 59%", max: 59, exclusiveMax: true },
  { value: "below60", label: "Below 60%", max: 60, exclusiveMax: true },
  { value: "from55", label: "55% and above (pass)", min: 55 },
  { value: "from60", label: "60% and above", min: 60 },
  { value: "from80", label: "80% and above", min: 80 },
];

const columns: Column<EnrollmentRow>[] = [
  {
    key: "studentArmyNumber",
    header: "Army No.",
    cell: (row) => (
      <span className="font-mono text-sm">{row.studentArmyNumber}</span>
    ),
  },
  {
    key: "fullName",
    header: "Student",
    cell: (row) => (
      <span className="tracking-wide">
        {row.rank}{" "}
        {displayName(row.fullName, row.courseCode, row.courseName, row.rank)}
      </span>
    ),
    sortable: true,
  },
  {
    key: "unit",
    header: "Unit",
    cell: (row) => row.unit ?? "—",
    sortable: true,
  },
  {
    key: "courseCode",
    header: "Course",
    cell: (row) => (
      <div>
        <span className="font-mono text-sm">{row.courseCode}</span>
        <p className="text-sm text-muted-foreground truncate max-w-[150px]">
          {row.intakeNumber}
        </p>
      </div>
    ),
  },
  {
    key: "year",
    header: "Year",
    cell: (row) => row.year,
    sortable: true,
  },
  {
    key: "averageMarks",
    header: "Average",
    cell: (row) =>
      row.averageMarks ? `${parseFloat(row.averageMarks).toFixed(1)}%` : "—",
    sortable: true,
  },
  {
    key: "grade",
    header: "Grade",
    cell: (row) => <GradeBadge grade={row.grade as "A" | "B" | "C" | "D" | "F" | null} />,
  },
  {
    key: "position",
    header: "Position",
    cell: (row) => <PositionBadge position={row.position} />,
  },
  {
    key: "status",
    header: "Status",
    cell: (row) => <StatusBadge status={row.status} />,
  },
];

export function EnrollmentsTable({
  data,
  courses,
  units,
  grades,
  statuses,
  filters,
}: {
  data: EnrollmentRow[];
  courses: string[];
  units: string[];
  grades: string[];
  statuses: string[];
  filters: {
    q: string;
    course: string;
    unit: string;
    grade: string;
    status: string;
    score: string;
    below: string;
    above: string;
    all: string;
  };
}) {
  const router = useRouter();
  const course = filters.course || ALL;
  const unit = filters.unit || ALL;
  const grade = filters.grade || ALL;
  const status = filters.status || ALL;
  const scorePreset = filters.score || ALL;
  const customBelow = filters.below;
  const customAbove = filters.above;

  function go(patch: Record<string, string>) {
    const next = new URLSearchParams();
    const merged = { ...filters, ...patch, page: "1" };
    for (const [key, value] of Object.entries(merged)) {
      if (value && value !== ALL) next.set(key, value);
    }
    const query = next.toString();
    router.push(query ? `/enrollments?${query}` : "/enrollments");
  }

  const hasFilter =
    course !== ALL ||
    unit !== ALL ||
    grade !== ALL ||
    status !== ALL ||
    scorePreset !== ALL ||
    customBelow.trim() !== "" ||
    customAbove.trim() !== "" ||
    filters.q !== "";

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-2">
        <Select value={course} onValueChange={(value) => go({ course: value })}>
          <SelectTrigger className="w-[160px]">
            <SelectValue placeholder="Course" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>All courses</SelectItem>
            {courses.map((c) => (
              <SelectItem key={c} value={c}>
                {c}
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

        <Select value={grade} onValueChange={(value) => go({ grade: value })}>
          <SelectTrigger className="w-[130px]">
            <SelectValue placeholder="Grade" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>All grades</SelectItem>
            {grades.map((g) => (
              <SelectItem key={g} value={g}>
                {g}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={status} onValueChange={(value) => go({ status: value })}>
          <SelectTrigger className="w-[160px]">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>All statuses</SelectItem>
            {statuses.map((s) => (
              <SelectItem key={s} value={s} className="capitalize">
                {s.replaceAll("_", " ")}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={scorePreset} onValueChange={(value) => go({ score: value })}>
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="Score" />
          </SelectTrigger>
          <SelectContent>
            {SCORE_PRESETS.map((p) => (
              <SelectItem key={p.value} value={p.value}>
                {p.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <div className="space-y-1">
          <Label htmlFor="below-pct" className="text-xs text-muted-foreground">
            Below %
          </Label>
          <Input
            id="below-pct"
            type="number"
            min={0}
            max={100}
            step={1}
            placeholder="e.g. 59"
            defaultValue={customBelow}
            name="below"
            form="enrollment-filters"
            className="w-[110px]"
          />
        </div>

        <div className="space-y-1">
          <Label htmlFor="above-pct" className="text-xs text-muted-foreground">
            At least %
          </Label>
          <Input
            id="above-pct"
            type="number"
            min={0}
            max={100}
            step={1}
            placeholder="e.g. 60"
            defaultValue={customAbove}
            name="above"
            form="enrollment-filters"
            className="w-[110px]"
          />
        </div>

        {hasFilter && (
          <Button
            variant="ghost"
            size="sm"
            className="mb-0.5"
            onClick={() => router.push("/enrollments")}
          >
            <X className="mr-1 h-3 w-3" />
            Clear
          </Button>
        )}
      </div>

      <form
        id="enrollment-filters"
        className="flex flex-wrap items-end gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          go({
            q: String(form.get("q") ?? ""),
            below: String(form.get("below") ?? ""),
            above: String(form.get("above") ?? ""),
          });
        }}
      >
        <input
          name="q"
          defaultValue={filters.q}
          placeholder="Search name, army number, unit, or course..."
          className="border-input bg-background h-9 min-w-64 flex-1 rounded-md border px-3 text-sm"
        />
        <Button type="submit" size="sm">Search</Button>
      </form>

      <DataTable
        columns={columns}
        data={data}
        hideSearch
        getRowKey={(row) => row.enrollmentId}
        onRowClick={(row) => router.push(`/enrollments/${row.enrollmentId}`)}
      />
    </div>
  );
}
