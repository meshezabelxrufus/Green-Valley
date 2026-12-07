"use client";

import Link from "next/link";
import { useMemo } from "react";
import { Plus } from "lucide-react";
import { useData } from "@/lib/store";
import { fmtDate, pkr } from "@/lib/format";
import { KYC_STATUS } from "@/lib/status";
import { bookingSummary } from "@/lib/selectors";
import type { Member } from "@/lib/types";
import { PageHeader, StatusBadge } from "@/components/common";
import { DataTable, useUrlParam, type Column } from "@/components/data-table";
import { MiniStat } from "@/components/kit";
import { Button } from "@/components/ui/button";

const MSTATUS = { active: "good", inactive: "neutral", blacklisted: "critical" } as const;

export default function MembersPage() {
  const data = useData();
  const kyc = useUrlParam("kyc");
  const stats = useMemo(() => {
    const plots: Record<string, number> = {};
    for (const p of data.plots) if (p.memberId && p.status !== "reserved") plots[p.memberId] = (plots[p.memberId] ?? 0) + 1;
    const out: Record<string, number> = {};
    for (const b of data.bookings) if (b.status === "active") out[b.memberId] = (out[b.memberId] ?? 0) + bookingSummary(b).overdue;
    return { plots, out };
  }, [data.plots, data.bookings]);

  const columns: Column<Member>[] = [
    { key: "no", header: "Membership", cell: (m) => <span className="font-mono text-xs">{m.membershipNo}</span>, sort: (m) => Number(m.membershipNo.split("-")[1]), csv: (m) => m.membershipNo },
    { key: "name", header: "Name", cell: (m) => <div><div className="font-medium">{m.name}</div><div className="text-xs text-muted-foreground">{m.guardianType} {m.guardianName}</div></div>, sort: (m) => m.name, csv: (m) => m.name },
    { key: "cnic", header: "CNIC", cell: (m) => <span className="tnum">{m.cnic}</span>, csv: (m) => m.cnic },
    { key: "phone", header: "Mobile", cell: (m) => <span className="tnum">{m.phone}</span>, csv: (m) => m.phone },
    { key: "city", header: "City", cell: (m) => m.city, sort: (m) => m.city },
    { key: "plots", header: "Plots", cell: (m) => stats.plots[m.id] ?? 0, sort: (m) => stats.plots[m.id] ?? 0, align: "right" },
    { key: "overdue", header: "Overdue", cell: (m) => (stats.out[m.id] ? <span className="text-red-600 dark:text-red-400">{pkr(stats.out[m.id])}</span> : "—"), sort: (m) => stats.out[m.id] ?? 0, csv: (m) => String(stats.out[m.id] ?? 0), align: "right" },
    { key: "kyc", header: "KYC", cell: (m) => <StatusBadge tone={KYC_STATUS[m.kyc.status].tone}>{KYC_STATUS[m.kyc.status].label}</StatusBadge>, sort: (m) => m.kyc.status, csv: (m) => m.kyc.status },
    { key: "status", header: "Status", cell: (m) => <StatusBadge tone={MSTATUS[m.status]}>{m.status[0].toUpperCase() + m.status.slice(1)}</StatusBadge>, sort: (m) => m.status, csv: (m) => m.status },
    { key: "joined", header: "Joined", cell: (m) => fmtDate(m.joinedOn), sort: (m) => m.joinedOn, csv: (m) => fmtDate(m.joinedOn) },
  ];
  const incomplete = data.members.filter((m) => m.kyc.status !== "verified").length;

  return (
    <>
      <PageHeader title="Members" description="Everyone who holds a file or plot in the society." actions={<Button render={<Link href="/members/new" />} nativeButton={false}><Plus /> New member</Button>} />
      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        <MiniStat label="Members" value={data.members.length} sub={`${data.members.filter((m) => m.status === "active").length} active`} />
        <MiniStat label="Plot holders" value={Object.keys(stats.plots).length} />
        <MiniStat label="KYC incomplete" value={incomplete} tone={incomplete ? "critical" : undefined} />
        <MiniStat label="With overdue dues" value={Object.values(stats.out).filter((v) => v > 0).length} />
      </div>
      <DataTable
        rows={data.members}
        columns={columns}
        search={(m) => `${m.name} ${m.membershipNo} ${m.cnic} ${m.phone} ${m.guardianName}`}
        filters={[
          { key: "kyc", label: "KYC", options: [{ value: "incomplete", label: "Incomplete" }, ...Object.entries(KYC_STATUS).map(([k, v]) => ({ value: k, label: v.label }))], test: (m, v) => (v === "incomplete" ? m.kyc.status !== "verified" : m.kyc.status === v) },
          { key: "status", label: "Status", options: [{ value: "active", label: "Active" }, { value: "inactive", label: "Inactive" }, { value: "blacklisted", label: "Blacklisted" }], test: (m, v) => m.status === v },
          { key: "city", label: "City", options: [...new Set(data.members.map((m) => m.city))].sort().map((c) => ({ value: c, label: c })), test: (m, v) => m.city === v },
          { key: "dues", label: "Dues", options: [{ value: "overdue", label: "Has overdue" }, { value: "clear", label: "Clear" }], test: (m, v) => (v === "overdue" ? (stats.out[m.id] ?? 0) > 0 : !stats.out[m.id]) },
        ]}
        initialFilters={kyc ? { kyc } : undefined}
        initialSort={{ key: "no", dir: "desc" }}
        rowHref={(m) => `/members/${m.id}`}
        exportName="members"
      />
    </>
  );
}
