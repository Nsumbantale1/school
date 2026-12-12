"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ListFilter } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { fullName, instructorPath, uniqueValues, visibleRecords } from "@/lib/instructors/roster";
import type { Instructor } from "@/lib/instructors/types";

export function InstructorsRoster({ records }: { records: Instructor[] }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [showArchived, setShowArchived] = useState(false);
  const [rank, setRank] = useState("");
  const [trade, setTrade] = useState("");
  const [appointment, setAppointment] = useState("");
  const [unit, setUnit] = useState("");
  const [education, setEducation] = useState("");

  const options = useMemo(
    () => ({
      rank: uniqueValues(records, "rank"),
      trade: uniqueValues(records, "trade"),
      appointment: uniqueValues(records, "appointment"),
      unit: uniqueValues(records, "unit"),
      education: uniqueValues(records, "education"),
    }),
    [records],
  );

  const visible = useMemo(
    () =>
      visibleRecords(records, {
        query,
        showArchived,
        rank: rank || undefined,
        trade: trade || undefined,
        appointment: appointment || undefined,
        unit: unit || undefined,
        education: education || undefined,
      }),
    [records, query, showArchived, rank, trade, appointment, unit, education],
  );

  const archivedCount = records.filter((record) => record.archived).length;
  const activeFilters = [rank, trade, appointment, unit, education].filter(Boolean).length + (showArchived ? 1 : 0);

  function clearFilters() {
    setRank("");
    setTrade("");
    setAppointment("");
    setUnit("");
    setEducation("");
    setShowArchived(false);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <form
          role="search"
          className="min-w-[16rem] flex-1"
          onSubmit={(event) => event.preventDefault()}
        >
          <Label htmlFor="instructor-search" className="sr-only">
            Search instructors
          </Label>
          <Input
            id="instructor-search"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search name, rank, appointment, trade, unit, or education"
            className="h-9 max-w-lg"
          />
        </form>
        <FiltersMenu
          active={activeFilters}
          options={options}
          rank={rank}
          trade={trade}
          appointment={appointment}
          unit={unit}
          education={education}
          showArchived={showArchived}
          archivedCount={archivedCount}
          onRank={setRank}
          onTrade={setTrade}
          onAppointment={setAppointment}
          onUnit={setUnit}
          onEducation={setEducation}
          onShowArchived={setShowArchived}
          onClear={clearFilters}
        />
        <p aria-live="polite" className="text-sm text-muted-foreground">
          {visible.length} {visible.length === 1 ? "person" : "people"}
        </p>
      </div>

      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Rank</TableHead>
              <TableHead>Name</TableHead>
              <TableHead>Appointment</TableHead>
              <TableHead>Unit</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {visible.length === 0 ? (
              <TableRow>
                <TableCell colSpan={4} className="py-8 text-center text-muted-foreground">
                  No instructors match this search.
                </TableCell>
              </TableRow>
            ) : (
              visible.map((person) => (
                <TableRow
                  key={person.id}
                  className="cursor-pointer"
                  onClick={() => router.push(instructorPath(person.id))}
                >
                  <TableCell>{person.rank || "—"}</TableCell>
                  <TableCell className="whitespace-normal font-medium">
                    {fullName(person)}
                    {person.archived ? (
                      <Badge variant="outline" className="ml-2">
                        Archived
                      </Badge>
                    ) : null}
                  </TableCell>
                  <TableCell className="whitespace-normal">{person.appointment || "—"}</TableCell>
                  <TableCell>{person.unit || "—"}</TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

function FiltersMenu({
  active,
  options,
  rank,
  trade,
  appointment,
  unit,
  education,
  showArchived,
  archivedCount,
  onRank,
  onTrade,
  onAppointment,
  onUnit,
  onEducation,
  onShowArchived,
  onClear,
}: {
  active: number;
  options: Record<"rank" | "trade" | "appointment" | "unit" | "education", string[]>;
  rank: string;
  trade: string;
  appointment: string;
  unit: string;
  education: string;
  showArchived: boolean;
  archivedCount: number;
  onRank: (value: string) => void;
  onTrade: (value: string) => void;
  onAppointment: (value: string) => void;
  onUnit: (value: string) => void;
  onEducation: (value: string) => void;
  onShowArchived: (value: boolean) => void;
  onClear: () => void;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [open]);

  return (
    <div ref={rootRef} className="relative">
      <Button
        type="button"
        variant="outline"
        aria-expanded={open}
        aria-controls="instructor-filters"
        onClick={() => setOpen((current) => !current)}
      >
        <ListFilter className="mr-2 h-4 w-4" />
        Filters
        {active > 0 ? (
          <Badge variant="secondary" className="ml-2">
            {active}
          </Badge>
        ) : null}
      </Button>
      {open ? (
        <div
          id="instructor-filters"
          className="absolute right-0 z-30 mt-2 w-72 rounded-xl border bg-popover p-3 text-popover-foreground shadow-md"
        >
          <div className="grid gap-3">
            <FilterField id="filter-rank" label="Rank" value={rank} options={options.rank} onChange={onRank} />
            <FilterField
              id="filter-appointment"
              label="Appointment"
              value={appointment}
              options={options.appointment}
              onChange={onAppointment}
            />
            <FilterField id="filter-trade" label="Trade" value={trade} options={options.trade} onChange={onTrade} />
            <FilterField id="filter-unit" label="Unit" value={unit} options={options.unit} onChange={onUnit} />
            <FilterField
              id="filter-education"
              label="Education"
              value={education}
              options={options.education}
              onChange={onEducation}
            />
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={showArchived}
                onChange={(event) => onShowArchived(event.target.checked)}
              />
              Show archived ({archivedCount})
            </label>
            <Button type="button" variant="ghost" size="sm" disabled={active === 0} onClick={onClear}>
              Clear filters
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function FilterField({
  id,
  label,
  value,
  options,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  options: string[];
  onChange: (value: string) => void;
}) {
  return (
    <div className="space-y-1">
      <Label htmlFor={id} className="text-xs">
        {label}
      </Label>
      <select
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="border-input bg-background h-8 w-full rounded-lg border px-2 text-sm"
      >
        <option value="">All</option>
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    </div>
  );
}
