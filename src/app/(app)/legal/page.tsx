"use client";

import Link from "next/link";
import { CalendarClock, Plus } from "lucide-react";
import { useData } from "@/lib/store";
import { DEMO_TODAY } from "@/lib/config";
import { daysBetween, fmtDate, pkr } from "@/lib/format";
import { CASE_STATUS } from "@/lib/status";
import { hearingsWithin, openCases } from "@/lib/selectors";
import type { LegalCase } from "@/lib/types";
import { PageHeader, Panel, StatusBadge } from "@/components/common";
import { DataTable, type Column } from "@/components/data-table";
import { MiniStat } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { CASE_CATEGORY, LegalTabs } from "./tabs";

export default function CasesPage() {
  const data = useData();
  const open = openCases(data);
  const week = hearingsWithin(data, 7);
  const columns: Column<LegalCase>[] = [
    { key: "no", header: "Case no.", cell: (c) => <span className="font-mono text-xs">{c.caseNo}</span>, sort: (c) => c.filedOn, csv: (c) => c.caseNo },
    { key: "title", header: "Title", cell: (c) => <div><div className="font-medium">{c.title}</div><div className="text-xs text-muted-foreground">{c.court}</div></div>, sort: (c) => c.title, csv: (c) => c.title },
    { key: "cat", header: "Type", cell: (c) => CASE_CATEGORY[c.category], sort: (c) => c.category, csv: (c) => CASE_CATEGORY[c.category] },
    { key: "role", header: "We are", cell: (c) => (c.societyRole === "plaintiff" ? "Plaintiff" : "Defendant"), sort: (c) => c.societyRole },
    { key: "lawyer", header: "Lawyer", cell: (c) => c.lawyer, sort: (c) => c.lawyer },
    { key: "next", header: "Next hearing", cell: (c) => (c.nextHearing ? <span className={c.nextHearing <= DEMO_TODAY ? "font-medium text-red-600 dark:text-red-400" : ""}>{fmtDate(c.nextHearing)}</span> : "—"), sort: (c) => c.nextHearing ?? "9999", csv: (c) => fmtDate(c.nextHearing) },
    { key: "status", header: "Status", cell: (c) => <StatusBadge tone={CASE_STATUS[c.status].tone}>{CASE_STATUS[c.status].label}</StatusBadge>, sort: (c) => c.status, csv: (c) => CASE_STATUS[c.status].label },
  ];
  return (
    <>
      <PageHeader title="Legal" description="Court cases, hearings and legal notices." actions={<Button render={<Link href="/legal/new" />} nativeButton={false}><Plus /> New case</Button>} />
      <LegalTabs />
      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        <MiniStat label="Open cases" value={open.length} sub={`${data.cases.length} in total`} />
        <MiniStat label="Hearings this week" value={week.length} tone={week.length ? "critical" : undefined} />
        <MiniStat label="Amount in dispute" value={pkr(open.reduce((s, c) => s + (c.claimAmount ?? 0), 0))} />
        <MiniStat label="Notices awaiting reply" value={data.notices.filter((n) => n.status === "sent").length} />
      </div>
      <div className="grid gap-4 xl:grid-cols-[1fr_320px]">
        <DataTable rows={data.cases} columns={columns} search={(c) => `${c.caseNo} ${c.title} ${c.opposingParty} ${c.court} ${c.lawyer}`} rowHref={(c) => `/legal/${c.id}`} exportName="legal-cases" initialSort={{ key: "next", dir: "asc" }}
          filters={[
            { key: "status", label: "Status", options: Object.entries(CASE_STATUS).map(([k, v]) => ({ value: k, label: v.label })), test: (c, v) => c.status === v },
            { key: "open", label: "Open/closed", options: [{ value: "open", label: "Open" }, { value: "closed", label: "Decided or closed" }], test: (c, v) => (v === "open") === !["decided", "closed"].includes(c.status) },
            { key: "cat", label: "Type", options: Object.entries(CASE_CATEGORY).map(([k, v]) => ({ value: k, label: v })), test: (c, v) => c.category === v },
          ]} />
        <Panel title="Next 14 days" action={<CalendarClock className="size-4 text-muted-foreground" />} bodyClassName="p-0">
          <ul className="divide-y">
            {hearingsWithin(data, 14).map((c) => (
              <li key={c.id}><Link href={`/legal/${c.id}`} className="flex gap-3 px-5 py-2.5 text-[13px] hover:bg-muted/40">
                <div className="w-12 shrink-0 text-center"><div className="text-lg font-semibold leading-none">{c.nextHearing!.slice(8)}</div><div className="text-[10px] uppercase text-muted-foreground">{daysBetween(DEMO_TODAY, c.nextHearing!) === 0 ? "Today" : `in ${daysBetween(DEMO_TODAY, c.nextHearing!)}d`}</div></div>
                <div className="min-w-0"><div className="truncate font-medium">{c.title}</div><div className="truncate text-xs text-muted-foreground">{c.court}</div></div>
              </Link></li>
            ))}
            {hearingsWithin(data, 14).length === 0 && <li className="px-5 py-6 text-center text-sm text-muted-foreground">No hearings in the next two weeks.</li>}
          </ul>
        </Panel>
      </div>
    </>
  );
}
