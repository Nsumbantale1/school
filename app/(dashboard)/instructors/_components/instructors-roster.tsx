"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SearchableSelect } from "@/components/searchable-select";
import {
  countBy,
  fullName,
  instructorPath,
  uniqueValues,
  visibleRecords,
} from "@/lib/instructors/roster";
import type { CountField, Instructor } from "@/lib/instructors/types";

const COUNT_GROUPS: { field: CountField; title: string }[] = [
  { field: "rank", title: "Rank" },
  { field: "trade", title: "Trade" },
  { field: "appointment", title: "Appointment" },
];

export function InstructorsRoster({ records }: { records: Instructor[] }) {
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

  const activeCount = records.filter((record) => !record.archived).length;
  const archivedCount = records.length - activeCount;
  const pool = showArchived ? records.length : activeCount;
  const filtering = Boolean(
    query.trim() || rank || trade || appointment || unit || education || showArchived,
  );

  function toggleCount(field: CountField, value: string) {
    const current =
      field === "rank" ? rank : field === "trade" ? trade : appointment;
    const next = current === value ? "" : value;
    if (field === "rank") setRank(next);
    else if (field === "trade") setTrade(next);
    else setAppointment(next);
  }

  function clearFilters() {
    setQuery("");
    setRank("");
    setTrade("");
    setAppointment("");
    setUnit("");
    setEducation("");
    setShowArchived(false);
  }

  return (
    <div className="space-y-6">
      <form role="search" className="space-y-2" onSubmit={(event) => event.preventDefault()}>
        <Label htmlFor="instructor-search">Search</Label>
        <Input
          id="instructor-search"
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Name, rank, appointment, trade, unit, or education"
          className="h-10"
        />
      </form>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <FilterSelect
          id="filter-rank"
          label="Rank"
          value={rank}
          options={options.rank}
          onChange={setRank}
        />
        <FilterSelect
          id="filter-appointment"
          label="Appointment"
          value={appointment}
          options={options.appointment}
          onChange={setAppointment}
        />
        <FilterSelect
          id="filter-trade"
          label="Trade"
          value={trade}
          options={options.trade}
          onChange={setTrade}
        />
        <FilterSelect
          id="filter-unit"
          label="Unit"
          value={unit}
          options={options.unit}
          onChange={setUnit}
        />
        <FilterSelect
          id="filter-education"
          label="Education"
          value={education}
          options={options.education}
          onChange={setEducation}
        />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="secondary" className="h-8 px-3 text-sm">
          Active {activeCount}
        </Badge>
        <Button
          type="button"
          variant={showArchived ? "default" : "outline"}
          aria-pressed={showArchived}
          onClick={() => setShowArchived((current) => !current)}
        >
          {showArchived ? "Showing archived" : "Show archived"} ({archivedCount})
        </Button>
        {filtering ? (
          <Button type="button" variant="ghost" onClick={clearFilters}>
            Clear filters
          </Button>
        ) : null}
      </div>

      <section aria-label="Counts" className="grid gap-3 lg:grid-cols-3">
        {COUNT_GROUPS.map((group) => {
          const items = countBy(records, group.field);
          const selected =
            group.field === "rank"
              ? rank
              : group.field === "trade"
                ? trade
                : appointment;
          return (
            <Card key={group.field} size="sm">
              <CardHeader>
                <CardTitle>
                  {group.title}
                  <span className="ml-2 font-normal text-muted-foreground">
                    {items.length}
                  </span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex max-h-40 flex-wrap gap-2 overflow-y-auto">
                  {items.map((item) => {
                    const pressed = selected === item.value;
                    return (
                      <button
                        key={item.value}
                        type="button"
                        aria-pressed={pressed}
                        aria-label={`Filter by ${group.title}: ${item.value} (${item.count})`}
                        onClick={() => toggleCount(group.field, item.value)}
                        className={
                          pressed
                            ? "max-w-full rounded-full bg-primary px-3 py-1 text-left text-sm text-primary-foreground"
                            : "max-w-full rounded-full border bg-muted/60 px-3 py-1 text-left text-sm"
                        }
                      >
                        <span className="break-words">{item.value}</span>
                        <span className="ml-2 tabular-nums opacity-80">{item.count}</span>
                      </button>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </section>
      <p className="text-xs text-muted-foreground">Counts are for active records.</p>

      <p aria-live="polite" className="text-sm text-muted-foreground">
        {visible.length === pool
          ? `${visible.length} shown`
          : `${visible.length} of ${pool} shown`}
      </p>

      {visible.length === 0 ? (
        <Card>
          <CardContent className="py-8 text-center text-sm text-muted-foreground">
            No instructors match these filters.
          </CardContent>
        </Card>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {visible.map((person) => (
            <li key={person.id}>
              <Link href={instructorPath(person.id)} className="block h-full">
                <Card className="h-full transition-colors hover:bg-muted/40" size="sm">
                  <CardHeader>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="secondary">{person.rank || "—"}</Badge>
                      {person.archived ? (
                        <Badge variant="outline">Archived</Badge>
                      ) : null}
                    </div>
                    <CardTitle className="text-base">{fullName(person)}</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-1">
                    <p className="break-words">{person.appointment || "—"}</p>
                    <p className="text-muted-foreground">{person.unit || "—"}</p>
                  </CardContent>
                </Card>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function FilterSelect({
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
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <SearchableSelect
        id={id}
        name={id}
        value={value}
        onValueChange={onChange}
        placeholder={`All ${label.toLowerCase()}`}
        options={options.map((option) => ({ value: option, label: option }))}
      />
    </div>
  );
}
