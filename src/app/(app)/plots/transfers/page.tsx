"use client";

import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { ArrowRight, Check, Plus, X } from "lucide-react";
import { useData, useStore } from "@/lib/store";
import { fmtDate, pkr } from "@/lib/format";
import { memberName, plotNo } from "@/lib/selectors";
import { requestTransfer } from "@/lib/actions";
import type { Transfer } from "@/lib/types";
import { PageHeader, StatusBadge } from "@/components/common";
import { DataTable, type Column } from "@/components/data-table";
import { Field, MiniStat, Select } from "@/components/kit";
import { ApprovalActions, MemberPicker, StepTrail } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { PlotTabs } from "../tabs";

const STATUS = { draft: ["Draft", "neutral"], pending_approval: ["Awaiting approval", "warning"], completed: ["Completed", "good"], rejected: ["Rejected", "critical"] } as const;

const Noc = ({ ok, label }: { ok: boolean; label: string }) => (
  <span className={`inline-flex items-center gap-1 text-xs ${ok ? "text-[var(--good-ink)]" : "text-red-600 dark:text-red-400"}`}>{ok ? <Check className="size-3" /> : <X className="size-3" />}{label}</span>
);

export default function TransfersPage() {
  const data = useData();
  const update = useStore((s) => s.update);
  const userId = useStore((s) => s.userId);
  const [open, setOpen] = useState(false);
  const [plotId, setPlotId] = useState("");
  const [to, setTo] = useState<string>();
  const eligible = data.plots.filter((p) => (p.status === "allotted" || p.status === "possession") && !data.transfers.some((t) => t.plotId === p.id && t.status === "pending_approval"));
  const plot = data.plots.find((p) => p.id === plotId);

  const columns: Column<Transfer>[] = [
    { key: "no", header: "Transfer no.", cell: (t) => <span className="font-medium">{t.transferNo}</span>, sort: (t) => t.transferNo },
    { key: "plot", header: "Plot", cell: (t) => <Link onClick={(e) => e.stopPropagation()} href={`/plots/${t.plotId}`} className="text-primary hover:underline">{plotNo(data, t.plotId)}</Link>, sort: (t) => plotNo(data, t.plotId) },
    { key: "parties", header: "From → To", cell: (t) => <span>{memberName(data, t.fromMemberId)} <ArrowRight className="inline size-3 text-muted-foreground" /> {memberName(data, t.toMemberId)}</span>, csv: (t) => `${memberName(data, t.fromMemberId)} -> ${memberName(data, t.toMemberId)}` },
    { key: "fee", header: "Fee", cell: (t) => pkr(t.fee), sort: (t) => t.fee, align: "right" },
    { key: "noc", header: "NOCs", cell: (t) => <div className="flex gap-2"><Noc ok={t.nocAccounts} label="Accounts" /><Noc ok={t.nocLegal} label="Legal" /></div> },
    { key: "date", header: "Requested", cell: (t) => fmtDate(t.requestedAt), sort: (t) => t.requestedAt },
    {
      key: "status", header: "Status / approval", sort: (t) => t.status, csv: (t) => STATUS[t.status][0],
      cell: (t) => {
        const a = data.approvals.find((x) => x.id === t.approvalId);
        return t.status === "pending_approval" && a ? (
          <div className="flex flex-wrap items-center gap-2" onClick={(e) => e.stopPropagation()}><StepTrail a={a} /><ApprovalActions a={a} /></div>
        ) : <StatusBadge tone={STATUS[t.status][1]}>{STATUS[t.status][0]}{t.completedAt ? ` · ${fmtDate(t.completedAt)}` : ""}</StatusBadge>;
      },
    },
  ];

  return (
    <>
      <PageHeader title="Plots & Sales" description="Plot transfers between members, with NOCs, fee and approval." actions={<Button onClick={() => setOpen(true)}><Plus /> New transfer</Button>} />
      <PlotTabs />
      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        <MiniStat label="Awaiting approval" value={data.transfers.filter((t) => t.status === "pending_approval").length} />
        <MiniStat label="Completed" value={data.transfers.filter((t) => t.status === "completed").length} />
        <MiniStat label="Transfer fee collected" value={pkr(data.transfers.filter((t) => t.status === "completed").reduce((s, t) => s + t.fee, 0))} />
        <MiniStat label="Rejected" value={data.transfers.filter((t) => t.status === "rejected").length} />
      </div>
      <DataTable
        rows={data.transfers.slice().reverse()}
        columns={columns}
        search={(t) => `${t.transferNo} ${plotNo(data, t.plotId)} ${memberName(data, t.fromMemberId)} ${memberName(data, t.toMemberId)}`}
        filters={[{ key: "status", label: "Status", options: Object.entries(STATUS).map(([k, v]) => ({ value: k, label: v[0] })), test: (t, v) => t.status === v }]}
        rowHref={(t) => `/plots/${t.plotId}`}
        exportName="transfers"
      />
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>New plot transfer</DialogTitle>
            <DialogDescription>Submits a transfer for approval. Ownership moves when the final approver signs off.</DialogDescription>
          </DialogHeader>
          <Field label="Plot (allotted or with possession)">
            <Select value={plotId} onChange={setPlotId}>
              <option value="">Choose a plot…</option>
              {eligible.map((p) => <option key={p.id} value={p.id}>{p.plotNo} · {p.size} · {memberName(data, p.memberId)}</option>)}
            </Select>
          </Field>
          {plot && <div className="text-xs text-muted-foreground">Current owner: <b className="text-foreground">{memberName(data, plot.memberId)}</b></div>}
          <Field label="Transfer to"><MemberPicker value={to} onChange={setTo} exclude={plot?.memberId ? [plot.memberId] : []} /></Field>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button disabled={!plot || !to} onClick={() => {
              update((d) => { requestTransfer(d, plotId, to!, userId); }, { action: "Created", entity: "transfer", entityId: plotId, summary: `Transfer requested for plot ${plot!.plotNo} to ${memberName(data, to)}` });
              toast.success("Transfer submitted for approval");
              setOpen(false); setPlotId(""); setTo(undefined);
            }}>Submit for approval</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
