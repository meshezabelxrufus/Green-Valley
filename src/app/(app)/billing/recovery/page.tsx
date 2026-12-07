"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Gavel, MessageCircle, Smartphone } from "lucide-react";
import { useData, useStore } from "@/lib/store";
import { DEMO_TODAY, SOCIETY } from "@/lib/config";
import { fmtDateTime, pkr } from "@/lib/format";
import { overdueInstallments, recoveryAging } from "@/lib/selectors";
import { PageHeader, Panel, StatusBadge } from "@/components/common";
import { AgingChart } from "@/components/charts";
import { DataTable, type Column } from "@/components/data-table";
import { MiniStat } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { BillingTabs, billStatus } from "../tabs";

type Row = { memberId: string; name: string; phone: string; plots: string[]; inst: number; instCount: number; bills: number; oldest: number };

export default function RecoveryPage() {
  const data = useData();
  const update = useStore((s) => s.update);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const aging = recoveryAging(data);
  const rows = useMemo(() => {
    const by: Record<string, Row> = {};
    const get = (id: string) => (by[id] ??= { memberId: id, name: data.members.find((m) => m.id === id)?.name ?? id, phone: data.members.find((m) => m.id === id)?.phone ?? "", plots: [], inst: 0, instCount: 0, bills: 0, oldest: 0 });
    for (const o of overdueInstallments(data)) {
      const r = get(o.memberId);
      r.inst += o.inst.amount - o.inst.paidAmount; r.instCount++; r.oldest = Math.max(r.oldest, o.days);
      const pn = data.plots.find((p) => p.id === o.plotId)?.plotNo ?? "";
      if (!r.plots.includes(pn)) r.plots.push(pn);
    }
    for (const b of data.bills) if (billStatus(b) === "overdue") get(b.memberId).bills += b.total - b.paidAmount;
    return Object.values(by).sort((a, b) => b.inst + b.bills - a.inst - a.bills);
  }, [data]);
  const notices = new Set(data.notices.map((n) => n.memberId));

  const send = (channel: "sms" | "whatsapp") => {
    const targets = rows.filter((r) => sel.has(r.memberId));
    update((d) => {
      for (const r of targets) d.reminders.push({ id: `rm${Date.now()}${r.memberId}`, at: new Date().toISOString(), memberId: r.memberId, channel, message: `Dear ${r.name}, ${pkr(r.inst + r.bills)} is overdue on your ${SOCIETY.shortName} account. Please pay by ${DEMO_TODAY.slice(8)}-${DEMO_TODAY.slice(5, 7)} to avoid surcharge. Helpline ${SOCIETY.phone}` });
    }, { action: "Created", entity: "member", entityId: "bulk", summary: `${targets.length} ${channel === "sms" ? "SMS" : "WhatsApp"} reminders queued` });
    toast.success(`${targets.length} ${channel === "sms" ? "SMS" : "WhatsApp"} reminders queued`, { description: "In the live system these go through the SMS gateway / WhatsApp Business API." });
    setSel(new Set());
  };

  const columns: Column<Row>[] = [
    { key: "sel", header: "", cell: (r) => <span onClick={(e) => e.stopPropagation()}><Checkbox checked={sel.has(r.memberId)} onCheckedChange={(c) => { const n = new Set(sel); if (c) n.add(r.memberId); else n.delete(r.memberId); setSel(n); }} aria-label={`Select ${r.name}`} /></span>, className: "w-8" },
    { key: "name", header: "Member", cell: (r) => <div><div className="font-medium">{r.name}</div><div className="text-xs text-muted-foreground">{r.phone}</div></div>, sort: (r) => r.name, csv: (r) => r.name },
    { key: "plots", header: "Plots", cell: (r) => r.plots.join(", ") || "—", csv: (r) => r.plots.join(" ") },
    { key: "inst", header: "Instalments overdue", cell: (r) => (r.inst ? <span className="tnum">{pkr(r.inst)} <span className="text-xs text-muted-foreground">({r.instCount})</span></span> : "—"), sort: (r) => r.inst, csv: (r) => String(r.inst), align: "right" },
    { key: "bills", header: "Bills overdue", cell: (r) => (r.bills ? pkr(r.bills) : "—"), sort: (r) => r.bills, csv: (r) => String(r.bills), align: "right" },
    { key: "oldest", header: "Oldest", cell: (r) => (r.oldest ? <StatusBadge tone={r.oldest > 90 ? "critical" : r.oldest > 30 ? "warning" : "neutral"}>{r.oldest} days</StatusBadge> : "—"), sort: (r) => r.oldest, csv: (r) => String(r.oldest) },
    { key: "act", header: "", cell: (r) => notices.has(r.memberId) ? <StatusBadge tone="info">Notice sent</StatusBadge> : r.oldest > 90 ? <Button size="xs" variant="outline" render={<Link onClick={(e) => e.stopPropagation()} href={`/legal/notices?member=${r.memberId}`} />} nativeButton={false}><Gavel /> Legal notice</Button> : null },
  ];
  const total = rows.reduce((s, r) => s + r.inst + r.bills, 0);

  return (
    <>
      <PageHeader title="Billing & Recovery" description="Who owes what, for how long. Remind them, then escalate to a legal notice after 90 days." />
      <BillingTabs />
      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        <MiniStat label="Total overdue" value={pkr(total)} tone="critical" />
        <MiniStat label="Defaulters" value={rows.length} />
        <MiniStat label="Over 90 days" value={rows.filter((r) => r.oldest > 90).length} sub="Eligible for legal notice" />
        <MiniStat label="Reminders sent" value={data.reminders.length} sub="This demo session" />
      </div>
      <div className="mb-4 grid gap-4 xl:grid-cols-[1fr_380px]">
        <Panel title="Instalment aging" description="Overdue plot instalments by days late"><AgingChart data={aging} /></Panel>
        <Panel title="Reminder log" bodyClassName="p-0 max-h-[300px] overflow-auto">
          {data.reminders.length === 0 ? <p className="px-5 py-6 text-center text-sm text-muted-foreground">No reminders sent yet. Select members below.</p> : (
            <ul className="divide-y">{[...data.reminders].reverse().slice(0, 30).map((r) => <li key={r.id} className="px-5 py-2 text-[12.5px]"><div className="flex items-center gap-1.5 font-medium">{r.channel === "sms" ? <Smartphone className="size-3.5" /> : <MessageCircle className="size-3.5" />}{data.members.find((m) => m.id === r.memberId)?.name}<span className="ml-auto text-xs font-normal text-muted-foreground">{fmtDateTime(r.at)}</span></div><div className="line-clamp-2 text-muted-foreground">{r.message}</div></li>)}</ul>
          )}
        </Panel>
      </div>
      <DataTable
        rows={rows}
        columns={columns}
        search={(r) => `${r.name} ${r.phone} ${r.plots.join(" ")}`}
        rowHref={(r) => `/members/${r.memberId}`}
        exportName="defaulters"
        filters={[{ key: "age", label: "Age", options: [{ value: "30", label: "Over 30 days" }, { value: "90", label: "Over 90 days" }], test: (r, v) => r.oldest > Number(v) }]}
        toolbar={<>
          <Button size="sm" variant="outline" onClick={() => setSel(new Set(rows.map((r) => r.memberId)))}>Select all</Button>
          <Button size="sm" disabled={!sel.size} onClick={() => send("sms")}><Smartphone /> SMS ({sel.size})</Button>
          <Button size="sm" disabled={!sel.size} onClick={() => send("whatsapp")}><MessageCircle /> WhatsApp ({sel.size})</Button>
        </>}
      />
    </>
  );
}
