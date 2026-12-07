"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { useData, useStore } from "@/lib/store";
import { fmtDateTime } from "@/lib/format";
import { SERVICE_STATUS } from "@/lib/status";
import { moveServiceRequest } from "@/lib/actions";
import { memberName, plotNo, userName } from "@/lib/selectors";
import type { ServiceStatus } from "@/lib/types";
import { Empty, PageHeader, Panel, StatusBadge } from "@/components/common";
import { Field, KeyValues, Select, Timeline } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { CATEGORY, PRIORITY, SOURCE } from "../meta";

const NEXT: Record<ServiceStatus, ServiceStatus | null> = { new: "assigned", assigned: "in_progress", in_progress: "resolved", resolved: null };
const NEXT_LABEL: Record<ServiceStatus, string> = { new: "Assign", assigned: "Start work", in_progress: "Mark resolved", resolved: "" };

export default function ServiceDetailPage() {
  const { id } = useParams<{ id: string }>();
  const data = useData();
  const update = useStore((s) => s.update);
  const userId = useStore((s) => s.userId);
  const s = data.serviceRequests.find((x) => x.id === id);
  const [assignee, setAssignee] = useState(s?.assigneeId ?? "");
  const [note, setNote] = useState("");
  if (!s) return <Empty title="Request not found" />;
  const dept = CATEGORY[s.category].dept;
  const team = [...data.staff].sort((a, b) => Number(b.department === dept) - Number(a.department === dept));
  const member = data.members.find((m) => m.id === s.memberId);
  const next = NEXT[s.status];
  const staffName = (sid?: string) => data.staff.find((x) => x.id === sid)?.name;

  const move = (to: ServiceStatus) => {
    const who = to === "assigned" ? assignee || team[0].id : undefined;
    const msg = note.trim() || (to === "assigned" ? `Assigned to ${staffName(who)}` : to === "in_progress" ? "Work started on site" : to === "resolved" ? "Issue fixed, resident informed" : "Reopened");
    update((d) => moveServiceRequest(d, s.id, to, userId, msg, who), { action: "Updated", entity: "service", entityId: s.id, summary: `${s.ticketNo} → ${SERVICE_STATUS[to].label}` });
    toast.success(`${s.ticketNo}: ${SERVICE_STATUS[to].label}`, { description: to === "resolved" ? "Resident notified by SMS." : undefined });
    setNote("");
  };

  return (
    <>
      <PageHeader title={`${s.ticketNo} · ${s.subject}`} description={<><StatusBadge tone={SERVICE_STATUS[s.status].tone}>{SERVICE_STATUS[s.status].label}</StatusBadge> <StatusBadge tone={PRIORITY[s.priority].tone}>{PRIORITY[s.priority].label} priority</StatusBadge> · Opened {fmtDateTime(s.createdAt)}</>} />
      <div className="grid gap-4 xl:grid-cols-[1fr_360px]">
        <div className="space-y-4">
          <Panel title="Details">
            <KeyValues items={[
              ["Resident", <Link key="m" href={`/members/${s.memberId}`} className="text-primary hover:underline">{memberName(data, s.memberId)}</Link>],
              ["Mobile", member?.phone ?? "—"],
              ["Plot", s.plotId ? <Link key="p" href={`/plots/${s.plotId}`} className="text-primary hover:underline">{plotNo(data, s.plotId)}</Link> : "Common area"],
              ["Category", CATEGORY[s.category].label], ["Received via", SOURCE[s.source]], ["Assigned to", staffName(s.assigneeId) ?? "Not assigned"],
            ]} />
            {s.description && <p className="mt-4 rounded-lg bg-muted/50 p-3 text-sm">{s.description}</p>}
          </Panel>
          <Panel title="Timeline">
            <Timeline items={[...s.timeline].reverse().map((t) => ({ at: fmtDateTime(t.at), title: SERVICE_STATUS[t.status].label, body: `${t.note} — ${data.users.some((u) => u.id === t.by) ? userName(data, t.by) : t.by === s.memberId ? memberName(data, t.by) : t.by}` }))} />
          </Panel>
        </div>
        <Panel title={next ? NEXT_LABEL[s.status] : "Resolved"}>
          <div className="space-y-3">
            {s.status === "new" && (
              <Field label="Assign to" hint={`Suggested: ${dept} team`}>
                <Select value={assignee || team[0].id} onChange={setAssignee}>{team.map((t) => <option key={t.id} value={t.id}>{t.name} · {t.department}</option>)}</Select>
              </Field>
            )}
            <Field label="Note (optional)"><Textarea value={note} onChange={(e) => setNote(e.target.value)} /></Field>
            {next ? <Button className="w-full" onClick={() => move(next)}>{NEXT_LABEL[s.status]}</Button> : <Button variant="outline" className="w-full" onClick={() => move("in_progress")}>Reopen</Button>}
          </div>
        </Panel>
      </div>
    </>
  );
}
