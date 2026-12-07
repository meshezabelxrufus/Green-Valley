"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Plus, Printer } from "lucide-react";
import { useData, useStore } from "@/lib/store";
import { DEMO_TODAY } from "@/lib/config";
import { fmtDate, pkr } from "@/lib/format";
import { overdueInstallments } from "@/lib/selectors";
import { createNotice } from "@/lib/actions";
import type { LegalNotice } from "@/lib/types";
import { PageHeader, StatusBadge } from "@/components/common";
import { DataTable, useUrlParam, type Column } from "@/components/data-table";
import { Field, PrintDialog, Select, TextInput } from "@/components/kit";
import { MemberPicker } from "@/components/shared";
import { NoticeDoc } from "@/components/print-docs";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { LegalTabs, NOTICE_STATUS, NOTICE_TYPE } from "../tabs";

export default function NoticesPage() {
  const data = useData();
  const update = useStore((s) => s.update);
  const qMember = useUrlParam("member");
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<string>();
  const [print, setPrint] = useState(false);
  const [reply, setReply] = useState("");
  const [f, setF] = useState({ type: "recovery" as LegalNotice["type"], memberId: "", to: "", subject: "", body: "" });

  const draftFor = (memberId: string, type: LegalNotice["type"]) => {
    const m = data.members.find((x) => x.id === memberId);
    if (!m) return;
    const od = overdueInstallments(data).filter((o) => o.memberId === memberId);
    const amt = od.reduce((s, o) => s + o.inst.amount - o.inst.paidAmount, 0);
    const plots = [...new Set(od.map((o) => data.plots.find((p) => p.id === o.plotId)?.plotNo))].join(", ");
    const bodies: Record<string, string> = {
      recovery: `Our records show that ${pkr(amt)} in instalments for plot ${plots || "—"} is overdue, some for more than 90 days, despite repeated reminders.\n\nYou are hereby called upon to clear the full amount with surcharge within 15 days of this notice. Failing this, the society will cancel your allotment under the terms of the booking form and proceed for recovery through the court at your cost.`,
      cancellation: `Your file for plot ${plots || "—"} is liable to cancellation due to non-payment of ${pkr(amt)}. Show cause within 15 days why it should not be cancelled.`,
      encroachment: `It has been observed that construction on your plot extends beyond the approved boundary onto society land. You are directed to remove the encroachment within 15 days.`,
      show_cause: `You are directed to show cause within 15 days why action should not be taken against you under the society's bylaws.`,
      other: "",
    };
    setF({ type, memberId, to: `${m.name} ${m.guardianType} ${m.guardianName}, ${m.address}`, subject: `${NOTICE_TYPE[type]} — ${m.membershipNo}`, body: bodies[type] });
  };
  useEffect(() => { if (qMember) { draftFor(qMember, "recovery"); setOpen(true); } }, [qMember]); // eslint-disable-line react-hooks/exhaustive-deps

  const send = (now: boolean) => {
    if (!f.to || f.body.trim().length < 10) { toast.error("Fill in the recipient and the notice text"); return; }
    let id = "";
    update((d) => { id = createNotice(d, { type: f.type, to: f.to, memberId: f.memberId || undefined, subject: f.subject, body: f.body }, now).id; }, { action: "Created", entity: "notice", entityId: "new", summary: `Legal notice ${now ? "sent" : "drafted"}: ${f.subject}` });
    toast.success(now ? "Notice sent" : "Saved as draft", { description: now ? "Dispatched by TCS courier and SMS. Reply due in 15 days." : undefined });
    setOpen(false);
    setView(id);
  };
  const n = data.notices.find((x) => x.id === view);
  const setStatus = (status: LegalNotice["status"], extra: Partial<LegalNotice> = {}) => {
    if (!n) return;
    update((d) => { Object.assign(d.notices.find((x) => x.id === n.id)!, { status, ...extra }); }, { action: "Updated", entity: "notice", entityId: n.id, summary: `${n.noticeNo} → ${NOTICE_STATUS[status].label}` });
    toast.success(NOTICE_STATUS[status].label);
  };

  const columns: Column<LegalNotice>[] = [
    { key: "no", header: "Notice", cell: (x) => <span className="font-mono text-xs">{x.noticeNo}</span>, sort: (x) => x.noticeNo, csv: (x) => x.noticeNo },
    { key: "type", header: "Type", cell: (x) => NOTICE_TYPE[x.type], sort: (x) => x.type, csv: (x) => NOTICE_TYPE[x.type] },
    { key: "to", header: "To", cell: (x) => <span className="line-clamp-1 max-w-[260px]">{x.to}</span>, csv: (x) => x.to },
    { key: "sent", header: "Sent", cell: (x) => fmtDate(x.sentOn), sort: (x) => x.sentOn ?? "", csv: (x) => fmtDate(x.sentOn) },
    { key: "reply", header: "Reply by", cell: (x) => (x.replyBy ? <span className={x.status === "sent" && x.replyBy < DEMO_TODAY ? "font-medium text-red-600 dark:text-red-400" : ""}>{fmtDate(x.replyBy)}</span> : "—"), sort: (x) => x.replyBy ?? "" },
    { key: "status", header: "Status", cell: (x) => <StatusBadge tone={NOTICE_STATUS[x.status].tone}>{NOTICE_STATUS[x.status].label}</StatusBadge>, sort: (x) => x.status, csv: (x) => x.status },
  ];

  return (
    <>
      <PageHeader title="Legal" description="Notices to members and others. Unanswered recovery notices can be escalated to a court case." actions={<Button onClick={() => { setF({ type: "recovery", memberId: "", to: "", subject: "", body: "" }); setOpen(true); }}><Plus /> New notice</Button>} />
      <LegalTabs />
      <DataTable rows={data.notices} columns={columns} search={(x) => `${x.noticeNo} ${x.to} ${x.subject}`} onRowClick={(x) => { setView(x.id); setReply(""); }} exportName="legal-notices" initialSort={{ key: "sent", dir: "desc" }}
        filters={[
          { key: "status", label: "Status", options: Object.entries(NOTICE_STATUS).map(([k, v]) => ({ value: k, label: v.label })), test: (x, v) => x.status === v },
          { key: "type", label: "Type", options: Object.entries(NOTICE_TYPE).map(([k, v]) => ({ value: k, label: v })), test: (x, v) => x.type === v },
        ]} />

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader><DialogTitle>New legal notice</DialogTitle><DialogDescription>Pick a member to fill in their dues automatically, or write to anyone.</DialogDescription></DialogHeader>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Type"><Select value={f.type} onChange={(v) => (f.memberId ? draftFor(f.memberId, v as "other") : setF({ ...f, type: v as "other" }))}>{Object.entries(NOTICE_TYPE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
            <Field label="Member (optional)"><MemberPicker value={f.memberId || undefined} onChange={(id) => draftFor(id, f.type)} /></Field>
            <Field label="To" className="sm:col-span-2"><TextInput value={f.to} onChange={(e) => setF({ ...f, to: e.target.value })} /></Field>
            <Field label="Subject" className="sm:col-span-2"><TextInput value={f.subject} onChange={(e) => setF({ ...f, subject: e.target.value })} /></Field>
            <Field label="Notice text" className="sm:col-span-2"><Textarea className="min-h-40" value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} /></Field>
          </div>
          <DialogFooter><Button variant="outline" onClick={() => send(false)}>Save draft</Button><Button onClick={() => send(true)}>Send notice</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!n && !open} onOpenChange={(o) => !o && setView(undefined)}>
        {n && (
          <DialogContent className="sm:max-w-2xl">
            <DialogHeader><DialogTitle>{n.noticeNo} · {n.subject}</DialogTitle><DialogDescription>To {n.to} · <StatusBadge tone={NOTICE_STATUS[n.status].tone}>{NOTICE_STATUS[n.status].label}</StatusBadge></DialogDescription></DialogHeader>
            <p className="max-h-56 overflow-y-auto whitespace-pre-line rounded-lg bg-muted/50 p-3 text-sm">{n.body}</p>
            {n.reply && <p className="text-sm"><b>Reply received {fmtDate(n.reply.receivedOn)}:</b> {n.reply.summary}</p>}
            {n.status === "sent" && <Field label="Record reply"><TextInput value={reply} placeholder="Summary of the reply" onChange={(e) => setReply(e.target.value)} /></Field>}
            {n.memberId && <Link href={`/members/${n.memberId}`} className="text-sm text-primary hover:underline">Open member file</Link>}
            <DialogFooter>
              <Button variant="outline" onClick={() => setPrint(true)}><Printer /> Print</Button>
              {n.status === "draft" && <Button onClick={() => setStatus("sent", { sentOn: DEMO_TODAY, replyBy: (() => { const t = new Date(DEMO_TODAY + "T00:00:00Z"); t.setUTCDate(t.getUTCDate() + 15); return t.toISOString().slice(0, 10); })() })}>Send now</Button>}
              {n.status === "sent" && <Button variant="outline" disabled={!reply.trim()} onClick={() => setStatus("replied", { reply: { receivedOn: DEMO_TODAY, summary: reply } })}>Save reply</Button>}
              {n.status === "sent" && <Button variant="destructive" render={<Link href="/legal/new" />} nativeButton={false} onClick={() => setStatus("escalated")}>Escalate to court</Button>}
            </DialogFooter>
          </DialogContent>
        )}
      </Dialog>
      <PrintDialog open={print} onOpenChange={setPrint} title="Legal notice">{n && <NoticeDoc n={n} />}</PrintDialog>
    </>
  );
}
