"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import { CheckCircle2, Printer, XCircle } from "lucide-react";
import { useData, useStore } from "@/lib/store";
import { DEMO_TODAY, SOCIETY } from "@/lib/config";
import { fmtDate, pkr } from "@/lib/format";
import { bookingSummary } from "@/lib/selectors";
import { addDocument } from "@/lib/actions";
import { PageHeader, Panel } from "@/components/common";
import { Field, PrintDialog, Select, TextInput } from "@/components/kit";
import { NocDoc } from "@/components/print-docs";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { DocTabs } from "../tabs";

const PURPOSE = {
  sale: { label: "Sale / transfer of plot", body: "certifies that the holder has cleared all dues payable to the society on the plot below up to date, and the society has no objection to its sale or transfer, subject to the transfer procedure and fee." },
  construction: { label: "Construction (map approval)", body: "certifies that the plot below has been handed over to the holder and the society has no objection to construction as per the approved building plan and society bylaws." },
  utility: { label: "Electricity / gas connection", body: "has no objection to the holder applying for an electricity / gas connection at the plot below from LESCO / SNGPL." },
  bank: { label: "Bank loan / mortgage", body: "confirms the holder's ownership of the plot below and has no objection to it being mortgaged with a bank, subject to the society's lien for any future dues." },
} as const;

export default function NocPage() {
  const data = useData();
  const update = useStore((s) => s.update);
  const userId = useStore((s) => s.userId);
  const [q, setQ] = useState("");
  const [plotId, setPlotId] = useState<string>();
  const [purpose, setPurpose] = useState<keyof typeof PURPOSE>("sale");
  const [body, setBody] = useState<string>();
  const [print, setPrint] = useState(false);
  const [ref, setRef] = useState("");
  const matches = useMemo(() => { const t = q.trim().toLowerCase(); return t ? data.plots.filter((p) => p.memberId && p.status !== "reserved" && (p.plotNo.toLowerCase().includes(t) || data.members.find((m) => m.id === p.memberId)?.name.toLowerCase().includes(t))).slice(0, 8) : []; }, [q, data]);
  const plot = data.plots.find((p) => p.id === plotId);
  const member = data.members.find((m) => m.id === plot?.memberId);
  const b = data.bookings.find((x) => x.id === plot?.bookingId);
  const sum = b ? bookingSummary(b) : null;
  const billsDue = plot ? data.bills.filter((x) => x.plotId === plot.id && x.status !== "paid" && x.dueDate < DEMO_TODAY).reduce((s, x) => s + x.total - x.paidAmount, 0) : 0;
  const pendingTransfer = plot && data.transfers.some((t) => t.plotId === plot.id && t.status === "pending_approval");
  const caseOpen = plot && data.cases.some((c) => !["decided", "closed"].includes(c.status) && c.links.some((l) => (l.kind === "plot" && l.id === plot.id) || (l.kind === "member" && l.id === plot.memberId)));
  const checks = plot ? [
    { ok: !sum?.overdue, label: "No overdue instalments", detail: sum?.overdue ? `${pkr(sum.overdue)} overdue` : undefined },
    { ok: !billsDue, label: "Maintenance bills paid", detail: billsDue ? `${pkr(billsDue)} unpaid` : undefined },
    { ok: !pendingTransfer, label: "No transfer in progress" },
    { ok: !caseOpen, label: "No open court case" },
    ...(purpose === "construction" ? [{ ok: plot.status === "possession", label: "Possession handed over" }] : []),
  ] : [];
  const ok = checks.every((c) => c.ok);
  const text = body ?? `${SOCIETY.name} ${PURPOSE[purpose].body}`;

  const issue = () => {
    if (!plot || !member) return;
    let no = "";
    update((d) => {
      const doc = addDocument(d, { title: `NOC — ${PURPOSE[purpose].label} — ${plot.plotNo}`, type: "noc", links: [{ kind: "member", id: member.id }, { kind: "plot", id: plot.id }], tags: ["noc", purpose], versions: [{ version: 1, fileName: `NOC-${plot.plotNo}.pdf`, sizeKb: 84, uploadedBy: userId, uploadedAt: new Date().toISOString() }] });
      no = doc.docNo;
      d.members.find((m) => m.id === member.id)!.history.push({ at: DEMO_TODAY, event: "NOC issued", detail: `${PURPOSE[purpose].label} for plot ${plot.plotNo} (${doc.docNo})` });
    }, { action: "Created", entity: "document", entityId: plot.id, summary: `NOC issued for ${plot.plotNo} — ${PURPOSE[purpose].label}` });
    setRef(`${SOCIETY.code}/NOC/${no.replace("DOC-", "")}`);
    setPrint(true);
    toast.success("NOC issued and filed under Documents");
  };

  return (
    <>
      <PageHeader title="Documents" description="Issue a No Objection Certificate after the system checks dues, transfers and cases." />
      <DocTabs />
      <div className="grid gap-4 xl:grid-cols-[1fr_380px]">
        <Panel title="Plot and purpose">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Find plot or holder" className="relative sm:col-span-2">
              <TextInput value={q} placeholder="e.g. A-12 or Kiran Mirza" onChange={(e) => setQ(e.target.value)} />
              {matches.length > 0 && !plot && (
                <ul className="absolute inset-x-0 top-full z-10 mt-1 divide-y rounded-lg border bg-popover text-sm shadow-md">{matches.map((p) => <li key={p.id}><button className="flex w-full justify-between px-3 py-2 text-left hover:bg-muted" onClick={() => { setPlotId(p.id); setQ(p.plotNo); }}><span className="font-medium">{p.plotNo}</span><span className="text-muted-foreground">{data.members.find((m) => m.id === p.memberId)?.name}</span></button></li>)}</ul>
              )}
            </Field>
            {plot && <p className="text-sm sm:col-span-2"><b>{plot.plotNo}</b> · {plot.size} · {member?.name} ({member?.membershipNo}) <button className="ml-2 text-xs text-primary hover:underline" onClick={() => { setPlotId(undefined); setQ(""); }}>Change</button></p>}
            <Field label="Purpose" className="sm:col-span-2"><Select value={purpose} onChange={(v) => { setPurpose(v as "sale"); setBody(undefined); }}>{Object.entries(PURPOSE).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</Select></Field>
            <Field label="Certificate text" className="sm:col-span-2"><Textarea className="min-h-28" value={text} onChange={(e) => setBody(e.target.value)} /></Field>
          </div>
        </Panel>
        <Panel title="Clearance checks" description={plot ? (ok ? "All clear. The NOC can be issued." : "Resolve these before issuing.") : "Pick a plot first."}>
          <ul className="space-y-2.5">
            {checks.map((c) => <li key={c.label} className="flex items-start gap-2 text-sm">{c.ok ? <CheckCircle2 className="mt-0.5 size-4 text-emerald-600" /> : <XCircle className="mt-0.5 size-4 text-red-600" />}<div>{c.label}{c.detail && <div className="text-xs text-red-600 dark:text-red-400">{c.detail}</div>}</div></li>)}
          </ul>
          <Button className="mt-4 w-full" disabled={!plot || !ok} onClick={issue}><Printer /> Issue NOC</Button>
          {plot && <p className="mt-2 text-center text-xs text-muted-foreground">Valid for 30 days from {fmtDate(DEMO_TODAY)}</p>}
        </Panel>
      </div>
      <PrintDialog open={print} onOpenChange={setPrint} title="No Objection Certificate">
        {plot && member && <NocDoc title={`No Objection Certificate — ${PURPOSE[purpose].label}`} refNo={ref} to={`${member.name} ${member.guardianType} ${member.guardianName} (CNIC ${member.cnic})`} plot={plot} body={text} />}
      </PrintDialog>
    </>
  );
}
