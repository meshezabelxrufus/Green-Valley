"use client";

import Link from "next/link";
import { useMemo } from "react";
import { toast } from "sonner";
import { KeyRound } from "lucide-react";
import { useData, useStore } from "@/lib/store";
import { fmtDate, pkr } from "@/lib/format";
import { bookingSummary, memberName } from "@/lib/selectors";
import { requestPossession } from "@/lib/actions";
import type { Plot } from "@/lib/types";
import { PageHeader, Panel, StatusBadge } from "@/components/common";
import { DataTable, type Column } from "@/components/data-table";
import { MiniStat } from "@/components/kit";
import { ApprovalActions, StepTrail } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { PlotTabs } from "../tabs";

export default function PossessionPage() {
  const data = useData();
  const update = useStore((s) => s.update);
  const userId = useStore((s) => s.userId);
  const open = new Set(data.blocks.filter((b) => b.possessionOpen).map((b) => b.id));
  const bookings = useMemo(() => Object.fromEntries(data.bookings.map((b) => [b.id, b])), [data.bookings]);
  const requests = data.approvals.filter((a) => a.type === "possession");
  const pendingIds = new Set(requests.filter((a) => a.status === "pending").map((a) => a.ref.id));
  const candidates = data.plots.filter((p) => p.status === "allotted" && open.has(p.block));
  const given = data.plots.filter((p) => p.status === "possession").sort((a, b) => (b.possessionDate ?? "").localeCompare(a.possessionDate ?? ""));

  const columns: Column<Plot>[] = [
    { key: "plot", header: "Plot", cell: (p) => <Link onClick={(e) => e.stopPropagation()} className="font-semibold text-primary hover:underline" href={`/plots/${p.id}`}>{p.plotNo}</Link>, sort: (p) => p.plotNo },
    { key: "owner", header: "Owner", cell: (p) => memberName(data, p.memberId), sort: (p) => memberName(data, p.memberId) },
    { key: "paid", header: "Paid", cell: (p) => `${bookingSummary(bookings[p.bookingId!]).pctPaid}%`, sort: (p) => bookingSummary(bookings[p.bookingId!]).pctPaid, align: "right" },
    { key: "overdue", header: "Overdue", cell: (p) => { const o = bookingSummary(bookings[p.bookingId!]).overdue; return o ? <span className="text-red-600 dark:text-red-400">{pkr(o)}</span> : "—"; }, sort: (p) => bookingSummary(bookings[p.bookingId!]).overdue, align: "right" },
    {
      key: "act", header: "", cell: (p) => {
        const o = bookingSummary(bookings[p.bookingId!]).overdue;
        if (pendingIds.has(p.id)) return <StatusBadge tone="warning">Requested</StatusBadge>;
        return o ? <StatusBadge tone="critical">Clear dues first</StatusBadge> : (
          <Button size="xs" variant="outline" onClick={(e) => { e.stopPropagation(); update((d) => { requestPossession(d, p.id, userId); }, { action: "Created", entity: "plot", entityId: p.id, summary: `Possession requested for plot ${p.plotNo}` }); toast.success(`Possession of ${p.plotNo} sent for approval`); }}>
            <KeyRound /> Request
          </Button>
        );
      },
    },
  ];

  return (
    <>
      <PageHeader title="Plots & Sales" description={`Possession is open in ${[...open].map((b) => "Block " + b).join(" and ")}. Members need clear dues before handover.`} />
      <PlotTabs />
      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        <MiniStat label="Possession given" value={given.length} />
        <MiniStat label="Houses occupied" value={data.plots.filter((p) => p.occupied).length} sub="Billed for water & electricity" />
        <MiniStat label="Eligible for handover" value={candidates.length} sub="Allotted plots in open blocks" />
        <MiniStat label="Awaiting approval" value={pendingIds.size} />
      </div>
      <div className="grid gap-4 xl:grid-cols-[1fr_380px]">
        <DataTable rows={candidates} columns={columns} search={(p) => `${p.plotNo} ${memberName(data, p.memberId)}`} rowHref={(p) => `/plots/${p.id}`} exportName="possession-eligible" pageSize={12} />
        <div className="space-y-4">
          <Panel title="Possession requests" bodyClassName="p-0">
            <ul className="divide-y">
              {requests.length === 0 && <li className="px-5 py-6 text-center text-sm text-muted-foreground">No requests.</li>}
              {requests.map((a) => (
                <li key={a.id} className="space-y-1.5 px-5 py-3">
                  <div className="text-[13px] font-medium">{a.title}</div>
                  <div className="flex flex-wrap items-center justify-between gap-2"><StepTrail a={a} /><ApprovalActions a={a} /></div>
                </li>
              ))}
            </ul>
          </Panel>
          <Panel title="Recent handovers" bodyClassName="p-0">
            <ul className="divide-y">
              {given.slice(0, 8).map((p) => (
                <li key={p.id} className="flex items-center justify-between px-5 py-2 text-[13px]">
                  <Link href={`/plots/${p.id}`} className="font-medium text-primary hover:underline">{p.plotNo}</Link>
                  <span className="truncate px-2 text-muted-foreground">{memberName(data, p.memberId)}</span>
                  <span className="text-xs text-muted-foreground">{fmtDate(p.possessionDate)}</span>
                </li>
              ))}
            </ul>
          </Panel>
        </div>
      </div>
    </>
  );
}
