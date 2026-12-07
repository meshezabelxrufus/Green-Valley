"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Download, Search, SearchX } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

export interface Column<T> {
  key: string;
  header: React.ReactNode;
  cell: (row: T) => React.ReactNode;
  /** value used for sorting; omit to make the column unsortable */
  sort?: (row: T) => string | number;
  /** plain value for CSV export; defaults to sort value */
  csv?: (row: T) => string | number;
  className?: string;
  align?: "right" | "center";
}

export interface Filter<T> {
  key: string;
  label: string;
  options: { value: string; label: string }[];
  test: (row: T, value: string) => boolean;
}

export function downloadCsv(filename: string, rows: (string | number)[][]) {
  const esc = (v: string | number) => {
    const s = String(v ?? "");
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const blob = new Blob(["﻿" + rows.map((r) => r.map(esc).join(",")).join("\n")], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  URL.revokeObjectURL(a.href);
}

export function NativeSelect({ value, onChange, children, className, ...rest }: Omit<React.SelectHTMLAttributes<HTMLSelectElement>, "onChange"> & { onChange: (v: string) => void }) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={cn("h-8 rounded-lg border border-input bg-background px-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50", className)}
      {...rest}
    >
      {children}
    </select>
  );
}

/** Reads ?key=value from the URL once on mount (avoids useSearchParams' Suspense requirement). */
export function useUrlParam(key: string): string | null {
  const [v, setV] = useState<string | null>(null);
  useEffect(() => {
    setV(new URLSearchParams(window.location.search).get(key));
  }, [key]);
  return v;
}

export function DataTable<T>({
  rows, columns, search, filters = [], rowHref, onRowClick, pageSize = 20, exportName, toolbar, initialFilters, initialSort, empty, dense,
}: {
  rows: T[];
  columns: Column<T>[];
  search?: (row: T) => string;
  filters?: Filter<T>[];
  rowHref?: (row: T) => string;
  onRowClick?: (row: T) => void;
  pageSize?: number;
  exportName?: string;
  toolbar?: React.ReactNode;
  initialFilters?: Record<string, string>;
  initialSort?: { key: string; dir: "asc" | "desc" };
  empty?: string;
  dense?: boolean;
}) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [fv, setFv] = useState<Record<string, string>>(initialFilters ?? {});
  const [sort, setSort] = useState(initialSort ?? null);
  const [page, setPage] = useState(0);

  const initKey = JSON.stringify(initialFilters ?? {});
  useEffect(() => {
    const f = JSON.parse(initKey) as Record<string, string>;
    if (Object.keys(f).length) setFv((x) => ({ ...x, ...f }));
  }, [initKey]);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    let out = rows.filter((r) => (!term || !search || search(r).toLowerCase().includes(term)) && filters.every((f) => !fv[f.key] || f.test(r, fv[f.key])));
    if (sort) {
      const col = columns.find((c) => c.key === sort.key);
      if (col?.sort) {
        const s = col.sort;
        out = out.slice().sort((a, b) => {
          const x = s(a), y = s(b);
          const c = typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y));
          return sort.dir === "asc" ? c : -c;
        });
      }
    }
    return out;
  }, [rows, q, fv, sort, filters, search, columns]);

  useEffect(() => setPage(0), [q, fv, sort]);
  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const view = filtered.slice(page * pageSize, page * pageSize + pageSize);

  const exportCsv = () => {
    const head = columns.map((c) => (typeof c.header === "string" ? c.header : c.key));
    const body = filtered.map((r) => columns.map((c) => (c.csv ? c.csv(r) : c.sort ? c.sort(r) : "")));
    downloadCsv(`${exportName ?? "export"}.csv`, [head, ...body]);
  };

  return (
    <div className="rounded-xl border bg-card">
      <div className="flex flex-wrap items-center gap-2 border-b p-3">
        {search && (
          <div className="relative w-full max-w-xs">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search…"
              className="h-8 w-full rounded-lg border border-input bg-background pl-8 pr-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            />
          </div>
        )}
        {filters.map((f) => (
          <NativeSelect key={f.key} value={fv[f.key] ?? ""} onChange={(v) => setFv((x) => ({ ...x, [f.key]: v }))} aria-label={f.label}>
            <option value="">{f.label}: All</option>
            {f.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </NativeSelect>
        ))}
        <div className="ml-auto flex items-center gap-2">
          {toolbar}
          {exportName && <Button variant="outline" size="sm" onClick={exportCsv}><Download /> CSV</Button>}
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-[13px]">
          <thead>
            <tr className="border-b bg-muted/40 text-left text-xs text-muted-foreground">
              {columns.map((c) => {
                const active = sort?.key === c.key;
                return (
                  <th key={c.key} className={cn("whitespace-nowrap px-3 py-2 font-medium", c.align === "right" && "text-right", c.align === "center" && "text-center", c.className)}>
                    {c.sort ? (
                      <button
                        className={cn("inline-flex items-center gap-1 hover:text-foreground", active && "text-foreground")}
                        onClick={() => setSort(active ? { key: c.key, dir: sort!.dir === "asc" ? "desc" : "asc" } : { key: c.key, dir: "asc" })}
                      >
                        {c.header}
                        {active && (sort!.dir === "asc" ? <ArrowUp className="size-3" /> : <ArrowDown className="size-3" />)}
                      </button>
                    ) : c.header}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y">
            {view.map((r, i) => {
              const href = rowHref?.(r);
              return (
                <tr
                  key={i}
                  onClick={href ? () => router.push(href) : onRowClick ? () => onRowClick(r) : undefined}
                  className={cn((href || onRowClick) && "cursor-pointer hover:bg-muted/50")}
                >
                  {columns.map((c) => (
                    <td key={c.key} className={cn("px-3", dense ? "py-1.5" : "py-2.5", c.align === "right" && "tnum text-right", c.align === "center" && "text-center", c.className)}>
                      {c.cell(r)}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
        {view.length === 0 && (
          <div className="flex flex-col items-center gap-2 py-12 text-center text-sm text-muted-foreground">
            <SearchX className="size-7 opacity-50" />
            {empty ?? "No records match these filters."}
          </div>
        )}
      </div>
      <div className="flex items-center justify-between gap-2 border-t px-3 py-2 text-xs text-muted-foreground">
        <span>
          {filtered.length === 0 ? "0 records" : `${page * pageSize + 1}–${Math.min(filtered.length, (page + 1) * pageSize)} of ${filtered.length.toLocaleString("en-PK")}`}
          {filtered.length !== rows.length && ` (filtered from ${rows.length.toLocaleString("en-PK")})`}
        </span>
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon-sm" disabled={page === 0} onClick={() => setPage((p) => p - 1)} aria-label="Previous page"><ChevronLeft /></Button>
          <span>Page {page + 1} of {pages}</span>
          <Button variant="ghost" size="icon-sm" disabled={page >= pages - 1} onClick={() => setPage((p) => p + 1)} aria-label="Next page"><ChevronRight /></Button>
        </div>
      </div>
    </div>
  );
}
