"use client";

import Link from "next/link";
import { useMemo } from "react";
import { Plus } from "lucide-react";
import { useData } from "@/lib/store";
import { pkr } from "@/lib/format";
import { PLOT_STATUS, PLOT_STATUS_ORDER } from "@/lib/status";
import { bookingSummary } from "@/lib/selectors";
import type { Plot } from "@/lib/types";
import { PageHeader, PlotStatusBadge } from "@/components/common";
import { DataTable, useUrlParam, type Column } from "@/components/data-table";
import { MiniStat } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { PlotTabs } from "../tabs";

const FEATURE = { corner: "Corner", park_facing: "Park", main_boulevard: "Boulevard" } as const;

export default function InventoryPage() {
  const data = useData();
  const status = useUrlParam("status");
  const members = useMemo(() => Object.fromEntries(data.members.map((m) => [m.id, m])), [data.members]);
  const bookings = useMemo(() => Object.fromEntries(data.bookings.map((b) => [b.id, b])), [data.bookings]);
  const avail = data.plots.filter((p) => p.status === "available");

  const columns: Column<Plot>[] = [
    { key: "plot", header: "Plot", cell: (p) => <span className="font-semibold">{p.plotNo}</span>, sort: (p) => p.block + String(p.row * 10 + p.col).padStart(3, "0"), csv: (p) => p.plotNo },
    { key: "street", header: "Street", cell: (p) => p.street, sort: (p) => p.street },
    { key: "size", header: "Size", cell: (p) => p.size, sort: (p) => p.size },
    { key: "features", header: "Features", cell: (p) => <span className="text-xs text-muted-foreground">{p.features.map((f) => FEATURE[f]).join(", ") || "—"}</span>, csv: (p) => p.features.join(" ") },
    { key: "price", header: "Price", cell: (p) => pkr(p.price), sort: (p) => p.price, align: "right" },
    { key: "status", header: "Status", cell: (p) => <PlotStatusBadge status={p.status} />, sort: (p) => PLOT_STATUS_ORDER.indexOf(p.status), csv: (p) => PLOT_STATUS[p.status].label },
    { key: "owner", header: "Owner / reserved for", cell: (p) => (p.memberId ? <Link onClick={(e) => e.stopPropagation()} className="text-primary hover:underline" href={`/members/${p.memberId}`}>{members[p.memberId]?.name}</Link> : <span className="text-muted-foreground">—</span>), sort: (p) => (p.memberId ? members[p.memberId]?.name ?? "" : ""), csv: (p) => (p.memberId ? members[p.memberId]?.name ?? "" : "") },
    { key: "paid", header: "Paid", cell: (p) => { const b = p.bookingId && bookings[p.bookingId]; return b ? `${bookingSummary(b).pctPaid}%` : "—"; }, sort: (p) => { const b = p.bookingId && bookings[p.bookingId]; return b ? bookingSummary(b).pctPaid : -1; }, align: "right" },
  ];

  return (
    <>
      <PageHeader title="Plots & Sales" description="Every plot in the scheme, with price, status and owner." actions={<Button render={<Link href="/plots/book" />} nativeButton={false}><Plus /> New booking</Button>} />
      <PlotTabs />
      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        <MiniStat label="Total plots" value={data.plots.length} sub={`${data.blocks.length} blocks`} />
        <MiniStat label="Available for sale" value={avail.length} sub={`${pkr(avail.reduce((s, p) => s + p.price, 0))} inventory value`} />
        <MiniStat label="Sold" value={data.plots.filter((p) => ["booked", "allotted", "possession"].includes(p.status)).length} sub={`${data.bookings.length} bookings`} />
        <MiniStat label="Possession given" value={data.plots.filter((p) => p.status === "possession").length} sub={`${data.plots.filter((p) => p.occupied).length} occupied`} />
      </div>
      <DataTable
        rows={data.plots}
        columns={columns}
        search={(p) => `${p.plotNo} ${p.street} ${p.size} ${p.memberId ? members[p.memberId]?.name : ""}`}
        filters={[
          { key: "status", label: "Status", options: PLOT_STATUS_ORDER.map((s) => ({ value: s, label: PLOT_STATUS[s].label })), test: (p, v) => p.status === v },
          { key: "block", label: "Block", options: ["A", "B", "C", "D", "E", "F"].map((b) => ({ value: b, label: `Block ${b}` })), test: (p, v) => p.block === v },
          { key: "size", label: "Size", options: [...new Set(data.plots.map((p) => p.size))].map((s) => ({ value: s, label: s })), test: (p, v) => p.size === v },
          { key: "feature", label: "Feature", options: Object.entries(FEATURE).map(([k, v]) => ({ value: k, label: v })), test: (p, v) => p.features.includes(v as keyof typeof FEATURE) },
        ]}
        initialFilters={status ? { status } : undefined}
        rowHref={(p) => `/plots/${p.id}`}
        exportName="plot-inventory"
      />
    </>
  );
}
