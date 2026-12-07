"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Plus } from "lucide-react";
import { useData, useStore } from "@/lib/store";
import { DEMO_TODAY } from "@/lib/config";
import { addDays, fmtDate, pkr } from "@/lib/format";
import { CASE_STATUS } from "@/lib/status";
import { addHearing } from "@/lib/actions";
import type { CaseStatus } from "@/lib/types";
import { Empty, PageHeader, Panel, StatusBadge } from "@/components/common";
import { Field, KeyValues, Select, TextInput, Timeline } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { CASE_CATEGORY, LegalTabs } from "../tabs";

export default function CasePage() {
  const { id } = useParams<{ id: string }>();
  const data = useData();
  const update = useStore((s) => s.update);
  const [open, setOpen] = useState(false);
  const [h, setH] = useState({ date: DEMO_TODAY, proceedings: "", nextDate: addDays(DEMO_TODAY, 28), status: "" });
  const c = data.cases.find((x) => x.id === id);
  if (!c) return <Empty title="Case not found" />;

  const linkOf = (k: string, i: string) => {
    if (k === "member") return { href: `/members/${i}`, label: data.members.find((m) => m.id === i)?.name ?? i, kind: "Member" };
    if (k === "plot") return { href: `/plots/${i}`, label: data.plots.find((p) => p.id === i)?.plotNo ?? i, kind: "Plot" };
    if (k === "land") return { href: `/land/${i}`, label: data.land.find((l) => l.id === i)?.code ?? i, kind: "Land parcel" };
    return null;
  };
  const save = () => {
    if (h.proceedings.trim().length < 5) { toast.error("Write what happened at the hearing"); return; }
    update((d) => addHearing(d, c.id, { date: h.date, proceedings: h.proceedings, nextDate: h.nextDate || undefined, status: (h.status || undefined) as CaseStatus | undefined }), { action: "Updated", entity: "case", entityId: c.id, summary: `Hearing recorded in ${c.caseNo}` });
    toast.success("Hearing recorded", { description: h.nextDate ? `Next date ${fmtDate(h.nextDate)} added to the calendar.` : undefined });
    setOpen(false);
    setH({ ...h, proceedings: "" });
  };
  const toggle = (item: string, done: boolean) => update((d) => { const x = d.cases.find((y) => y.id === c.id)!; x.checklist = x.checklist.map((k) => (k.item === item ? { ...k, done } : k)); }, { action: "Updated", entity: "case", entityId: c.id, summary: `${c.caseNo}: ${item} ${done ? "done" : "undone"}` });

  return (
    <>
      <PageHeader title={c.title} description={<>{c.caseNo} · {c.court} · <StatusBadge tone={CASE_STATUS[c.status].tone}>{CASE_STATUS[c.status].label}</StatusBadge></>} actions={<Button onClick={() => setOpen(true)}><Plus /> Record hearing</Button>} />
      <LegalTabs />
      <div className="grid gap-4 xl:grid-cols-[1fr_360px]">
        <div className="space-y-4">
          <Panel title="Case details">
            <KeyValues items={[
              ["Type", CASE_CATEGORY[c.category]], ["Society is", c.societyRole === "plaintiff" ? "Plaintiff" : "Defendant"], ["Opposing party", c.opposingParty],
              ["Court", c.court], ["Judge", c.judge], ["Our lawyer", c.lawyer],
              ["Filed on", fmtDate(c.filedOn)], ["Next hearing", c.nextHearing ? fmtDate(c.nextHearing) : "—"], ["Claim", c.claimAmount ? pkr(c.claimAmount) : "—"],
            ]} />
            {c.links.length > 0 && <div className="mt-4 flex flex-wrap gap-2">{c.links.map((l) => { const x = linkOf(l.kind, l.id); return x && <Link key={l.id} href={x.href} className="rounded-full border px-3 py-1 text-xs hover:bg-muted"><span className="text-muted-foreground">{x.kind}:</span> {x.label}</Link>; })}</div>}
          </Panel>
          <Panel title={`Hearings (${c.hearings.length})`}>
            {c.hearings.length === 0 ? <p className="text-sm text-muted-foreground">No hearings yet.</p> : <Timeline items={[...c.hearings].reverse().map((x) => ({ at: fmtDate(x.date), title: x.proceedings, body: x.nextDate ? `Adjourned to ${fmtDate(x.nextDate)}` : undefined }))} />}
          </Panel>
        </div>
        <Panel title="Document checklist" description={`${c.checklist.filter((k) => k.done).length} of ${c.checklist.length} ready`}>
          <div className="space-y-3">{c.checklist.map((k) => <label key={k.item} className="flex items-start gap-2.5 text-sm"><Checkbox className="mt-0.5" checked={k.done} onCheckedChange={(v) => toggle(k.item, !!v)} /><span className={k.done ? "" : "text-muted-foreground"}>{k.item}</span></label>)}</div>
        </Panel>
      </div>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Record hearing</DialogTitle><DialogDescription>{c.caseNo}</DialogDescription></DialogHeader>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Hearing date"><TextInput type="date" value={h.date} onChange={(e) => setH({ ...h, date: e.target.value })} /></Field>
            <Field label="Next date (if adjourned)"><TextInput type="date" value={h.nextDate} onChange={(e) => setH({ ...h, nextDate: e.target.value })} /></Field>
            <Field label="What happened" className="sm:col-span-2"><Textarea value={h.proceedings} placeholder="e.g. Arguments heard, respondent sought time to file reply" onChange={(e) => setH({ ...h, proceedings: e.target.value })} /></Field>
            <Field label="Change case status" className="sm:col-span-2"><Select value={h.status} onChange={(v) => setH({ ...h, status: v, nextDate: v === "decided" || v === "closed" ? "" : h.nextDate })}><option value="">No change</option>{Object.entries(CASE_STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</Select></Field>
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button><Button onClick={save}>Save hearing</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
