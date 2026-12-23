"use client";

import * as React from "react";
import { GradeBadge } from "@/components/grade-badge";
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
import { Clock, Pencil, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { RequestResultChangeDialog } from "./request-result-change-dialog";

export interface ResultRow {
  resultId: number;
  studentArmyNumber: string;
  fullName: string;
  unit: string | null;
  rank: string;
  courseCode: string;
  intakeNumber: string;
  subjectName: string;
  marksObtained: string;
  maxMarks: string;
  grade: string | null;
  enteredByName: string | null;
  canRequestChange: boolean;
  pendingChange: { id: number; requestNumber: string } | null;
}

const ALL = "__all__";

const baseColumns: Column<ResultRow>[] = [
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
        {row.rank} {displayName(row.fullName, row.courseCode, null, row.rank)}
      </span>
    ),
    sortable: true,
  },
  {
    key: "unit",
    header: "Unit",
    cell: (row) => row.unit ?? "—",
  },
  {
    key: "courseCode",
    header: "Course",
    cell: (row) => (
      <div>
        <span className="font-mono text-sm">{row.courseCode}</span>
        <p className="text-sm text-muted-foreground">{row.intakeNumber}</p>
      </div>
    ),
  },
  {
    key: "subjectName",
    header: "Subject",
    cell: (row) => row.subjectName,
    sortable: true,
  },
  {
    key: "marksObtained",
    header: "Marks",
    cell: (row) =>
      `${parseFloat(row.marksObtained).toFixed(1)} / ${parseFloat(row.maxMarks).toFixed(0)}`,
  },
  {
    key: "percentage",
    header: "Percentage",
    cell: (row) => {
      const max = parseFloat(row.maxMarks);
      const percentage = max > 0 ? (parseFloat(row.marksObtained) / max) * 100 : 0;
      return `${percentage.toFixed(1)}%`;
    },
  },
  {
    key: "grade",
    header: "Grade",
    cell: (row) => (
      <GradeBadge grade={row.grade as "A" | "B" | "C" | "D" | "F" | null} />
    ),
  },
  {
    key: "enteredByName",
    header: "Entered By",
    cell: (row) => row.enteredByName ?? "—",
  },
];

export function ResultsTable({
  data,
  courses,
  units,
  grades,
  filters,
}: {
  data: ResultRow[];
  courses: string[];
  units: string[];
  grades: string[];
  filters: { q: string; course: string; unit: string; grade: string; below: string; all: string };
}) {
  const router = useRouter();
  const [changeTarget, setChangeTarget] = React.useState<ResultRow | null>(null);
  const showChangeColumn = React.useMemo(
    () => data.some((row) => row.canRequestChange || row.pendingChange),
    [data],
  );
  const columns = React.useMemo<Column<ResultRow>[]>(() => {
    if (!showChangeColumn) return baseColumns;
    return [
      ...baseColumns,
      {
        key: "change",
        header: "Change",
        cell: (row) =>
          row.pendingChange ? (
            <Link
              href={`/results/changes/${row.pendingChange.id}`}
              className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-900 hover:underline dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200"
            >
              <Clock className="h-3 w-3" />
              {row.pendingChange.requestNumber}
            </Link>
          ) : row.canRequestChange ? (
            <Button
              variant="ghost"
              size="sm"
              className="h-7 px-2 text-xs"
              onClick={() => setChangeTarget(row)}
            >
              <Pencil className="mr-1 h-3 w-3" />
              Request change
            </Button>
          ) : null,
      },
    ];
  }, [showChangeColumn]);
  const course = filters.course || ALL;
  const unit = filters.unit || ALL;
  const grade = filters.grade || ALL;
  const customBelow = filters.below;

  function go(patch: Record<string, string>) {
    const next = new URLSearchParams();
    const merged = { ...filters, ...patch, page: "1" };
    for (const [key, value] of Object.entries(merged)) {
      if (value && value !== ALL) next.set(key, value);
    }
    const query = next.toString();
    router.push(query ? `/results?${query}` : "/results");
  }

  const hasFilter =
    course !== ALL ||
    unit !== ALL ||
    grade !== ALL ||
    customBelow.trim() !== "" ||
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

        <div className="space-y-1">
          <Label htmlFor="result-below" className="text-xs text-muted-foreground">
            Subject below %
          </Label>
          <Input
            id="result-below"
            type="number"
            min={0}
            max={100}
            step={1}
            placeholder="e.g. 59"
            defaultValue={customBelow}
            name="below"
            form="result-filters"
            className="w-[110px]"
          />
        </div>

        {hasFilter && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => router.push("/results")}
          >
            <X className="mr-1 h-3 w-3" />
            Clear
          </Button>
        )}
      </div>

      <form
        id="result-filters"
        className="flex max-w-lg gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          go({
            q: String(form.get("q") ?? ""),
            below: String(form.get("below") ?? ""),
          });
        }}
      >
        <input
          name="q"
          defaultValue={filters.q}
          placeholder="Search name, army number, unit, course, or subject..."
          className="border-input bg-background h-9 w-full rounded-md border px-3 text-sm"
        />
        <Button type="submit" size="sm">Search</Button>
      </form>

      <DataTable
        columns={columns}
        data={data}
        hideSearch
        getRowKey={(row) => row.resultId}
      />

      <RequestResultChangeDialog
        result={changeTarget}
        onOpenChange={(open) => {
          if (!open) setChangeTarget(null);
        }}
      />
    </div>
  );
}
