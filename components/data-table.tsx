"use client";

import * as React from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { studentSearchBlob } from "@/lib/utils/display-name";

export interface Column<T> {
  key: string;
  header: string;
  cell: (row: T) => React.ReactNode;
  sortable?: boolean;
}

interface DataTableProps<T> {
  columns: Column<T>[];
  data: T[];
  searchKey?: string;
  searchKeys?: string[];
  searchPlaceholder?: string;
  hideSearch?: boolean;
  onRowClick?: (row: T) => void;
  getRowKey: (row: T) => string | number;
}

function rowMatchesSearch<T>(row: T, keys: string[], query: string): boolean {
  const record = row as Record<string, unknown>;
  const q = query.trim().toLowerCase().replace(/\s+/g, " ");
  if (!q) return true;

  const parts = keys.map((key) => String(record[key] ?? ""));
  const fullName = typeof record.fullName === "string" ? record.fullName : "";
  const army =
    typeof record.armyNumber === "string"
      ? record.armyNumber
      : typeof record.studentArmyNumber === "string"
        ? record.studentArmyNumber
        : "";

  if (fullName) {
    parts.push(studentSearchBlob(fullName, army));
  }

  const blob = parts.join(" ").toLowerCase().replace(/\s+/g, " ");
  if (blob.includes(q)) return true;
  const compactQ = q.replace(/\s+/g, "");
  return compactQ.length >= 2 && blob.replace(/\s+/g, "").includes(compactQ);
}

export function DataTable<T>({
  columns,
  data,
  searchKey,
  searchKeys,
  searchPlaceholder = "Search...",
  hideSearch = false,
  onRowClick,
  getRowKey,
}: DataTableProps<T>) {
  const [search, setSearch] = React.useState("");
  const [sortKey, setSortKey] = React.useState<string | null>(null);
  const [sortDir, setSortDir] = React.useState<"asc" | "desc">("asc");

  const keys = searchKeys ?? (searchKey ? [searchKey] : []);
  const showSearch = !hideSearch && keys.length > 0;

  const filtered = React.useMemo(() => {
    if (!search || keys.length === 0) return data;
    return data.filter((row) => rowMatchesSearch(row, keys, search));
  }, [data, search, keys]);

  const sorted = React.useMemo(() => {
    if (!sortKey) return filtered;
    return [...filtered].sort((a, b) => {
      const aVal = String((a as Record<string, unknown>)[sortKey] ?? "");
      const bVal = String((b as Record<string, unknown>)[sortKey] ?? "");
      const cmp = aVal.localeCompare(bVal);
      return sortDir === "asc" ? cmp : -cmp;
    });
  }, [filtered, sortKey, sortDir]);

  const handleSort = (key: string) => {
    if (sortKey === key) {
      setSortDir(sortDir === "asc" ? "desc" : "asc");
    } else {
      setSortKey(key);
      setSortDir("asc");
    }
  };

  return (
    <div className="space-y-4">
      {showSearch && (
        <Input
          placeholder={searchPlaceholder}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="max-w-lg"
        />
      )}
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              {columns.map((col) => (
                <TableHead
                  key={col.key}
                  className={col.sortable ? "cursor-pointer select-none" : ""}
                  onClick={col.sortable ? () => handleSort(col.key) : undefined}
                >
                  <span className="flex items-center gap-1">
                    {col.header}
                    {col.sortable && sortKey === col.key && (
                      <span className="text-xs">
                        {sortDir === "asc" ? "\u2191" : "\u2193"}
                      </span>
                    )}
                  </span>
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {sorted.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={columns.length}
                  className="h-24 text-center text-muted-foreground"
                >
                  No results found.
                </TableCell>
              </TableRow>
            ) : (
              sorted.map((row) => (
                <TableRow
                  key={getRowKey(row)}
                  className={onRowClick ? "cursor-pointer" : ""}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                >
                  {columns.map((col) => (
                    <TableCell key={col.key}>{col.cell(row)}</TableCell>
                  ))}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
      <p className="text-xs text-muted-foreground">
        {sorted.length} of {data.length} record(s)
      </p>
    </div>
  );
}
