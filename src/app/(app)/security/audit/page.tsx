"use client";

import { useData } from "@/lib/store";
import { fmtDateTime } from "@/lib/format";
import { userName } from "@/lib/selectors";
import type { AuditEntry } from "@/lib/types";
import { PageHeader, StatusBadge } from "@/components/common";
import { DataTable, type Column } from "@/components/data-table";
import { SecurityTabs } from "../tabs";

const TONE: Record<string, "good" | "critical" | "info" | "warning" | "neutral"> = { Created: "info", Updated: "warning", Approved: "good", Posted: "good", Rejected: "critical", Deleted: "critical", Login: "neutral", Logout: "neutral" };

export default function AuditPage() {
  const data = useData();
  const columns: Column<AuditEntry>[] = [
    { key: "at", header: "When", cell: (a) => <span className="whitespace-nowrap">{fmtDateTime(a.at)}</span>, sort: (a) => a.at, csv: (a) => a.at },
    { key: "user", header: "User", cell: (a) => userName(data, a.userId), sort: (a) => userName(data, a.userId), csv: (a) => userName(data, a.userId) },
    { key: "action", header: "Action", cell: (a) => <StatusBadge tone={TONE[a.action] ?? "neutral"}>{a.action}</StatusBadge>, sort: (a) => a.action, csv: (a) => a.action },
    { key: "entity", header: "Record", cell: (a) => <span className="capitalize text-muted-foreground">{a.entity}</span>, sort: (a) => a.entity, csv: (a) => a.entity },
    { key: "summary", header: "What changed", cell: (a) => <div className="max-w-[460px]"><div>{a.summary}</div>{(a.oldValue || a.newValue) && <div className="text-xs text-muted-foreground">{a.oldValue && <span className="line-through">{a.oldValue.slice(0, 60)}</span>}{a.oldValue && a.newValue && " → "}{a.newValue?.slice(0, 60)}</div>}</div>, csv: (a) => a.summary },
    { key: "ip", header: "IP", cell: (a) => <span className="font-mono text-xs">{a.ip}</span>, csv: (a) => a.ip },
  ];
  const actions = [...new Set(data.audit.map((a) => a.action))].sort();
  const entities = [...new Set(data.audit.map((a) => a.entity))].sort();

  return (
    <>
      <PageHeader title="Users & Security" description="Every create, edit, approval and posting, with who did it, when and from where. Entries cannot be edited or deleted." />
      <SecurityTabs />
      <DataTable rows={data.audit} columns={columns} search={(a) => `${a.summary} ${userName(data, a.userId)} ${a.entityId}`} exportName="audit-log" initialSort={{ key: "at", dir: "desc" }} pageSize={25}
        filters={[
          { key: "user", label: "User", options: data.users.map((u) => ({ value: u.id, label: u.name })), test: (a, v) => a.userId === v },
          { key: "action", label: "Action", options: actions.map((x) => ({ value: x, label: x })), test: (a, v) => a.action === v },
          { key: "entity", label: "Record", options: entities.map((x) => ({ value: x, label: x[0].toUpperCase() + x.slice(1) })), test: (a, v) => a.entity === v },
        ]} />
    </>
  );
}
