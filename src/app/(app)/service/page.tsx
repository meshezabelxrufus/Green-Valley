"use client";

import Link from "next/link";
import { useState } from "react";
import { KanbanSquare, List, Plus } from "lucide-react";
import { useData } from "@/lib/store";
import { DEMO_TODAY } from "@/lib/config";
import { daysBetween, fmtDate } from "@/lib/format";
import { SERVICE_STATUS } from "@/lib/status";
import { memberName, plotNo } from "@/lib/selectors";
import type { ServiceRequest, ServiceStatus } from "@/lib/types";
import { PageHeader, StatusBadge } from "@/components/common";
import { DataTable, type Column } from "@/components/data-table";
import { MiniStat } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { CATEGORY, PRIORITY, SOURCE } from "./meta";

const ORDER: ServiceStatus[] = ["new", "assigned", "in_progress", "resolved"];

export default function ServicePage() {
  const data = useData();
  const [view, setView] = useState<"board" | "list">("board");
  const staff = (id?: string) => data.staff.find((s) => s.id === id)?.name ?? "—";
  const open = data.serviceRequests.filter((s) => s.status !== "resolved");
  const resolved = data.serviceRequests.filter((s) => s.status === "resolved");
  const avgDays = resolved.length ? resolved.reduce((a, s) => a + daysBetween(s.createdAt.slice(0, 10), (s.timeline.at(-1)?.at ?? s.createdAt).slice(0, 10)), 0) / resolved.length : 0;

  const columns: Column<ServiceRequest>[] = [
    { key: "no", header: "Ticket", cell: (s) => <span className="font-mono text-xs">{s.ticketNo}</span>, sort: (s) => s.createdAt, csv: (s) => s.ticketNo },
    { key: "subject", header: "Subject", cell: (s) => <div><div className="font-medium">{s.subject}</div><div className="text-xs text-muted-foreground">{CATEGORY[s.category].label}</div></div>, csv: (s) => s.subject },
    { key: "member", header: "Resident", cell: (s) => <div>{memberName(data, s.memberId)}<div className="text-xs text-muted-foreground">{s.plotId ? plotNo(data, s.plotId) : ""}</div></div>, sort: (s) => memberName(data, s.memberId), csv: (s) => memberName(data, s.memberId) },
    { key: "priority", header: "Priority", cell: (s) => <StatusBadge tone={PRIORITY[s.priority].tone}>{PRIORITY[s.priority].label}</StatusBadge>, sort: (s) => ["high", "medium", "low"].indexOf(s.priority), csv: (s) => s.priority },
    { key: "assignee", header: "Assigned to", cell: (s) => staff(s.assigneeId), sort: (s) => staff(s.assigneeId) },
    { key: "date", header: "Opened", cell: (s) => fmtDate(s.createdAt), sort: (s) => s.createdAt, csv: (s) => fmtDate(s.createdAt) },
    { key: "status", header: "Status", cell: (s) => <StatusBadge tone={SERVICE_STATUS[s.status].tone}>{SERVICE_STATUS[s.status].label}</StatusBadge>, sort: (s) => ORDER.indexOf(s.status), csv: (s) => s.status },
  ];

  return (
    <>
      <PageHeader title="Service Requests" description="Complaints from residents, from the front desk, phone or the resident portal." actions={<>
        <div className="flex rounded-lg border p-0.5">
          <button onClick={() => setView("board")} className={cn("flex items-center gap-1 rounded-md px-2.5 py-1 text-sm", view === "board" ? "bg-muted font-medium" : "text-muted-foreground")}><KanbanSquare className="size-4" /> Board</button>
          <button onClick={() => setView("list")} className={cn("flex items-center gap-1 rounded-md px-2.5 py-1 text-sm", view === "list" ? "bg-muted font-medium" : "text-muted-foreground")}><List className="size-4" /> List</button>
        </div>
        <Button render={<Link href="/service/new" />} nativeButton={false}><Plus /> New request</Button>
      </>} />
      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        <MiniStat label="Open" value={open.length} sub={`${open.filter((s) => s.priority === "high").length} high priority`} tone={open.length ? "critical" : undefined} />
        <MiniStat label="Not yet assigned" value={data.serviceRequests.filter((s) => s.status === "new").length} />
        <MiniStat label="Resolved" value={resolved.length} sub={`${data.serviceRequests.length} in total`} tone="good" />
        <MiniStat label="Average time to resolve" value={`${avgDays.toFixed(1)} days`} />
      </div>
      {view === "list" ? (
        <DataTable rows={data.serviceRequests} columns={columns} search={(s) => `${s.ticketNo} ${s.subject} ${memberName(data, s.memberId)} ${s.plotId ? plotNo(data, s.plotId) : ""}`} rowHref={(s) => `/service/${s.id}`} exportName="service-requests" initialSort={{ key: "date", dir: "desc" }}
          filters={[
            { key: "status", label: "Status", options: ORDER.map((s) => ({ value: s, label: SERVICE_STATUS[s].label })), test: (s, v) => s.status === v },
            { key: "cat", label: "Category", options: Object.entries(CATEGORY).map(([k, v]) => ({ value: k, label: v.label })), test: (s, v) => s.category === v },
            { key: "priority", label: "Priority", options: Object.entries(PRIORITY).map(([k, v]) => ({ value: k, label: v.label })), test: (s, v) => s.priority === v },
            { key: "source", label: "Source", options: Object.entries(SOURCE).map(([k, v]) => ({ value: k, label: v })), test: (s, v) => s.source === v },
          ]} />
      ) : (
        <div className="grid gap-3 lg:grid-cols-4">
          {ORDER.map((st) => {
            const items = data.serviceRequests.filter((s) => s.status === st).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
            return (
              <div key={st} className="flex flex-col rounded-xl bg-muted/50 p-2">
                <div className="flex items-center justify-between px-1.5 pb-2 pt-1"><StatusBadge tone={SERVICE_STATUS[st].tone}>{SERVICE_STATUS[st].label}</StatusBadge><span className="text-xs text-muted-foreground">{items.length}</span></div>
                <div className="flex max-h-[620px] flex-col gap-2 overflow-y-auto">
                  {items.slice(0, st === "resolved" ? 20 : 100).map((s) => (
                    <Link key={s.id} href={`/service/${s.id}`} className="rounded-lg border bg-card p-3 text-[13px] shadow-xs hover:border-ring/50">
                      <div className="flex items-center justify-between gap-2"><span className="font-mono text-[11px] text-muted-foreground">{s.ticketNo}</span>{s.priority === "high" && <StatusBadge tone="critical">High</StatusBadge>}</div>
                      <div className="mt-1 font-medium leading-snug">{s.subject}</div>
                      <div className="mt-1 text-xs text-muted-foreground">{s.plotId ? plotNo(data, s.plotId) + " · " : ""}{memberName(data, s.memberId)}</div>
                      <div className="mt-1.5 flex justify-between text-[11px] text-muted-foreground"><span>{staff(s.assigneeId)}</span><span>{daysBetween(s.createdAt.slice(0, 10), DEMO_TODAY)}d ago</span></div>
                    </Link>
                  ))}
                  {st === "resolved" && items.length > 20 && <button onClick={() => setView("list")} className="py-1 text-xs text-primary hover:underline">{items.length - 20} more in list view</button>}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}
