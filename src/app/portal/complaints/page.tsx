"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Plus } from "lucide-react";
import { useData, useStore } from "@/lib/store";
import { usePortal } from "@/lib/portal";
import { fmtDate, fmtDateTime } from "@/lib/format";
import { SERVICE_STATUS } from "@/lib/status";
import { createServiceRequest } from "@/lib/actions";
import type { ServiceCategory } from "@/lib/types";
import { StatusBadge } from "@/components/common";
import { Field, Select, TextInput, Timeline } from "@/components/kit";
import { PortalCard } from "@/components/portal";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { CATEGORY } from "@/app/(app)/service/meta";

export default function PortalComplaints() {
  const data = useData();
  const update = useStore((s) => s.update);
  const memberId = usePortal((s) => s.memberId)!;
  const [open, setOpen] = useState(false);
  const [viewId, setViewId] = useState<string>();
  const plots = data.plots.filter((p) => p.memberId === memberId && p.status !== "reserved");
  const [f, setF] = useState({ plotId: plots.find((p) => p.occupied)?.id ?? plots[0]?.id ?? "", category: "plumbing" as ServiceCategory, subject: "", description: "" });
  const [err, setErr] = useState("");
  const tickets = data.serviceRequests.filter((s) => s.memberId === memberId).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const t = tickets.find((x) => x.id === viewId);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    if (q.get("new")) setOpen(true);
    if (q.get("id")) setViewId(q.get("id")!);
  }, []);

  const submit = () => {
    if (f.subject.trim().length < 5) return setErr("Tell us briefly what the problem is");
    let no = "", id = "";
    update((d) => { const s = createServiceRequest(d, { memberId, plotId: f.plotId || undefined, category: f.category, priority: "medium", subject: f.subject, description: f.description, source: "portal" }, memberId); no = s.ticketNo; id = s.id; }, { action: "Created", entity: "service", entityId: "new", summary: `Complaint filed on resident portal: ${f.subject}`, by: memberId });
    toast.success(`Complaint ${no} registered`, { description: "The society office has been notified. You'll get an SMS when it's assigned." });
    setOpen(false); setErr(""); setF({ ...f, subject: "", description: "" }); setViewId(id);
  };
  const who = (by: string) => (by === memberId ? "You" : data.users.find((u) => u.id === by)?.name ?? "Society office");

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between"><h1 className="text-xl font-semibold">Complaints</h1><Button onClick={() => setOpen(true)}><Plus /> New complaint</Button></div>
      {tickets.length === 0 ? <PortalCard><p className="text-sm text-muted-foreground">You haven&apos;t registered any complaints.</p></PortalCard> : (
        <PortalCard>
          <ul className="divide-y">
            {tickets.map((s) => (
              <li key={s.id}><button onClick={() => setViewId(s.id)} className="flex w-full items-center gap-3 py-3 text-left text-sm hover:text-primary">
                <div className="min-w-0 flex-1"><div className="truncate font-medium">{s.subject}</div><div className="text-xs text-muted-foreground">{s.ticketNo} · {CATEGORY[s.category].label} · {fmtDate(s.createdAt)}</div></div>
                <StatusBadge tone={SERVICE_STATUS[s.status].tone}>{SERVICE_STATUS[s.status].label}</StatusBadge>
              </button></li>
            ))}
          </ul>
        </PortalCard>
      )}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>New complaint</DialogTitle><DialogDescription>The maintenance team usually responds within 24 hours.</DialogDescription></DialogHeader>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Where"><Select value={f.plotId} onChange={(v) => setF({ ...f, plotId: v })}><option value="">Common area / street</option>{plots.map((p) => <option key={p.id} value={p.id}>Plot {p.plotNo}</option>)}</Select></Field>
            <Field label="Type"><Select value={f.category} onChange={(v) => setF({ ...f, category: v as ServiceCategory })}>{Object.entries(CATEGORY).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</Select></Field>
            <Field label="What's wrong" error={err} className="sm:col-span-2"><TextInput invalid={!!err} value={f.subject} placeholder="e.g. Street light not working outside my house" onChange={(e) => { setF({ ...f, subject: e.target.value }); setErr(""); }} /></Field>
            <Field label="More details (optional)" className="sm:col-span-2"><Textarea value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></Field>
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button><Button onClick={submit}>Submit</Button></DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog open={!!t} onOpenChange={(o) => !o && setViewId(undefined)}>
        {t && (
          <DialogContent>
            <DialogHeader><DialogTitle>{t.subject}</DialogTitle><DialogDescription>{t.ticketNo} · <StatusBadge tone={SERVICE_STATUS[t.status].tone}>{SERVICE_STATUS[t.status].label}</StatusBadge></DialogDescription></DialogHeader>
            {t.description && <p className="rounded-lg bg-muted/50 p-3 text-sm">{t.description}</p>}
            {t.assigneeId && <p className="text-sm">Assigned to <b>{data.staff.find((s) => s.id === t.assigneeId)?.name}</b> ({data.staff.find((s) => s.id === t.assigneeId)?.phone})</p>}
            <Timeline items={[...t.timeline].reverse().map((x) => ({ at: fmtDateTime(x.at), title: SERVICE_STATUS[x.status].label, body: `${x.note} — ${who(x.by)}` }))} />
          </DialogContent>
        )}
      </Dialog>
    </div>
  );
}
