"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Receipt } from "lucide-react";
import { useData, useStore } from "@/lib/store";
import { DEMO_TODAY } from "@/lib/config";
import { addDays, fmtDate, fmtMonth, monthKey, pkr } from "@/lib/format";
import { billLinesFor, generateBills } from "@/lib/actions";
import { PageHeader, Panel, StatusBadge } from "@/components/common";
import { MiniStat } from "@/components/kit";
import { ConfirmDialog } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { BillingTabs } from "../tabs";

export default function GeneratePage() {
  const data = useData();
  const update = useStore((s) => s.update);
  const userId = useStore((s) => s.userId);
  const [confirm, setConfirm] = useState(false);
  const month = monthKey(DEMO_TODAY);
  const done = data.bills.some((b) => b.month === month);
  const preview = useMemo(() => {
    const plots = data.plots.filter((p) => p.status === "possession" && p.memberId && p.possessionDate && monthKey(p.possessionDate) < month);
    const heads: Record<string, number> = {};
    let total = 0;
    const rows = plots.map((p) => {
      const lines = billLinesFor(data, p.id, month);
      const t = lines.reduce((s, l) => s + l.amount, 0);
      for (const l of lines) { const k = l.head === "electricity" ? "Electricity" : l.label; heads[k] = (heads[k] ?? 0) + l.amount; }
      total += t;
      return { p, t, occupied: p.occupied };
    });
    return { rows, heads, total };
  }, [data, month]);
  const history = useMemo(() => {
    const m: Record<string, { n: number; amt: number; paid: number }> = {};
    for (const b of data.bills) { const x = (m[b.month] ??= { n: 0, amt: 0, paid: 0 }); x.n++; x.amt += b.total; if (b.status === "paid") x.paid += b.total; }
    return Object.entries(m).sort((a, b) => b[0].localeCompare(a[0]));
  }, [data.bills]);

  const run = () => {
    let n = 0;
    update((d) => { n = generateBills(d, month, userId); }, { action: "Created", entity: "bill", entityId: month, summary: `Bills generated for ${fmtMonth(month)}`, newValue: pkr(preview.total) });
    toast.success(`${n} bills generated for ${fmtMonth(month)}`, { description: "A journal voucher posted the charges to residents' receivable. SMS alerts queued." });
  };

  return (
    <>
      <PageHeader title="Billing & Recovery" description="Check the run before it posts. Each occupied house also gets water and metered electricity." actions={<Button onClick={() => setConfirm(true)} disabled={done || !preview.rows.length}><Receipt /> {done ? `${fmtMonth(month)} already billed` : `Generate ${fmtMonth(month)} bills`}</Button>} />
      <BillingTabs />
      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        <MiniStat label="Billing month" value={fmtMonth(month)} sub={`Issue ${fmtDate(DEMO_TODAY)} · due ${fmtDate(addDays(DEMO_TODAY, 14))}`} />
        <MiniStat label="Bills" value={preview.rows.length} sub={`${preview.rows.filter((r) => r.occupied).length} occupied houses`} />
        <MiniStat label="Total to bill" value={pkr(preview.total)} />
        <MiniStat label="Status" value={done ? <StatusBadge tone="good">Generated</StatusBadge> : <StatusBadge tone="warning">Not run yet</StatusBadge>} />
      </div>
      <div className="grid gap-4 xl:grid-cols-[1fr_380px]">
        <Panel title="Preview" description="First 50 bills in this run" bodyClassName="p-0 max-h-[520px] overflow-auto">
          <table className="w-full text-[13px]">
            <thead className="sticky top-0 bg-card text-xs text-muted-foreground"><tr><th className="px-5 py-2 text-left font-medium">Plot</th><th className="px-3 py-2 text-left font-medium">Size</th><th className="px-3 py-2 text-left font-medium">House</th><th className="px-5 py-2 text-right font-medium">Bill</th></tr></thead>
            <tbody className="divide-y">{preview.rows.slice(0, 50).map((r) => <tr key={r.p.id}><td className="px-5 py-1.5 font-medium">{r.p.plotNo}</td><td className="px-3 py-1.5">{r.p.size}</td><td className="px-3 py-1.5 text-muted-foreground">{r.occupied ? "Occupied" : "Vacant plot"}</td><td className="tnum px-5 py-1.5 text-right">{pkr(r.t)}</td></tr>)}</tbody>
          </table>
        </Panel>
        <div className="space-y-4">
          <Panel title="By charge head" bodyClassName="p-0">
            <ul className="divide-y text-[13px]">{Object.entries(preview.heads).map(([k, v]) => <li key={k} className="flex justify-between px-5 py-2"><span>{k}</span><span className="tnum">{pkr(v)}</span></li>)}<li className="flex justify-between px-5 py-2 font-semibold"><span>Total</span><span className="tnum">{pkr(preview.total)}</span></li></ul>
          </Panel>
          <Panel title="Past runs" bodyClassName="p-0">
            <ul className="divide-y text-[13px]">{history.map(([m, x]) => <li key={m} className="flex justify-between px-5 py-2"><span>{fmtMonth(m)} <span className="text-muted-foreground">· {x.n} bills</span></span><span className="tnum">{Math.round((x.paid / x.amt) * 100)}% collected</span></li>)}</ul>
          </Panel>
        </div>
      </div>
      <ConfirmDialog open={confirm} onOpenChange={setConfirm} title={`Generate ${preview.rows.length} bills for ${fmtMonth(month)}?`} body={`Total ${pkr(preview.total)}. This posts a journal voucher (residents' receivable against maintenance and utility income) and cannot be run twice for the same month.`} confirmLabel="Generate bills" onConfirm={run} />
    </>
  );
}
