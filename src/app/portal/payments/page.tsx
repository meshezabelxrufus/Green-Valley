"use client";

import { useState } from "react";
import { toast } from "sonner";
import { useData, useStore } from "@/lib/store";
import { usePortal } from "@/lib/portal";
import { fmtDate, pkr } from "@/lib/format";
import { bookingSummary } from "@/lib/selectors";
import { receiveInstallmentPayment } from "@/lib/actions";
import { StatusBadge } from "@/components/common";
import { PortalCard, PortalPayDialog } from "@/components/portal";
import { instStatus } from "@/components/shared";
import { Button } from "@/components/ui/button";

const TONE = { paid: "good", overdue: "critical", part: "warning", due: "warning", upcoming: "neutral" } as const;
const LABEL = { paid: "Paid", overdue: "Overdue", part: "Part paid", due: "Due", upcoming: "Upcoming" } as const;

export default function PortalPayments() {
  const data = useData();
  const update = useStore((s) => s.update);
  const memberId = usePortal((s) => s.memberId)!;
  const [pay, setPay] = useState<{ bookingId: string; amount: number } | null>(null);
  const [all, setAll] = useState<Record<string, boolean>>({});
  const bookings = data.bookings.filter((b) => b.memberId === memberId && b.status === "active");
  const plotNo = (id: string) => data.plots.find((p) => p.id === id)?.plotNo ?? "";

  const paid = (ref: string) => {
    if (!pay) return "";
    let no = "";
    const plot = plotNo(data.bookings.find((b) => b.id === pay.bookingId)!.plotId);
    update((d) => { no = receiveInstallmentPayment(d, pay.bookingId, pay.amount, { mode: "bank_transfer", bankGl: "1120", instrumentNo: ref }, memberId)?.voucherNo ?? ""; }, { action: "Posted", entity: "voucher", entityId: pay.bookingId, summary: `Online instalment payment for plot ${plot} via resident portal (1Bill ${ref})`, newValue: pkr(pay.amount), by: memberId });
    toast.success("Payment received", { description: `Receipt ${no}` });
    return no;
  };

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">Plot instalments</h1>
      {bookings.length === 0 && <PortalCard><p className="text-sm text-muted-foreground">You have no plots with instalments due.</p></PortalCard>}
      {bookings.map((b) => {
        const s = bookingSummary(b);
        const plan = data.paymentPlans.find((p) => p.id === b.planId);
        const dueNow = b.installments.filter((i) => i.paidAmount < i.amount && i.dueDate <= "2026-12-06").reduce((a, i) => a + i.amount - i.paidAmount, 0);
        const nextAmt = s.next ? s.next.amount - s.next.paidAmount : 0;
        const rows = all[b.id] ? b.installments : b.installments.filter((i) => instStatus(i) !== "paid").slice(0, 6);
        return (
          <PortalCard key={b.id} title={`Plot ${plotNo(b.plotId)} · ${plan?.name ?? ""}`} action={<span className="text-xs text-muted-foreground">{b.bookingNo}</span>}>
            <div className="mb-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
              <div><div className="text-xs text-muted-foreground">Price</div><div className="tnum font-medium">{pkr(b.netPrice)}</div></div>
              <div><div className="text-xs text-muted-foreground">Paid</div><div className="tnum font-medium">{pkr(s.paid)} ({s.pctPaid}%)</div></div>
              <div><div className="text-xs text-muted-foreground">Remaining</div><div className="tnum font-medium">{pkr(s.outstanding)}</div></div>
              <div><div className="text-xs text-muted-foreground">Overdue</div><div className={`tnum font-medium ${s.overdue ? "text-red-600 dark:text-red-400" : ""}`}>{pkr(s.overdue)}</div></div>
            </div>
            <div className="mb-4 flex flex-wrap gap-2">
              {dueNow > 0 && <Button onClick={() => setPay({ bookingId: b.id, amount: dueNow })}>Pay overdue {pkr(dueNow)}</Button>}
              {nextAmt > 0 && <Button variant={dueNow ? "outline" : "default"} onClick={() => setPay({ bookingId: b.id, amount: dueNow + nextAmt })}>{dueNow ? `Pay overdue + next (${pkr(dueNow + nextAmt)})` : `Pay next instalment ${pkr(nextAmt)}`}</Button>}
            </div>
            {s.outstanding === 0 ? <p className="text-sm text-emerald-700 dark:text-emerald-400">Fully paid. Thank you.</p> : <>
            <div className="overflow-x-auto">
              <table className="w-full text-[13px]">
                <thead className="text-xs text-muted-foreground"><tr className="border-b"><th className="py-2 text-left font-medium">Instalment</th><th className="py-2 text-left font-medium">Due</th><th className="py-2 text-right font-medium">Amount</th><th className="py-2 text-right font-medium">Paid</th><th className="py-2 pl-3 text-left font-medium">Status</th></tr></thead>
                <tbody className="divide-y">
                  {rows.map((i) => { const st = instStatus(i); return <tr key={i.id}><td className="py-2">{i.label}</td><td className="py-2">{fmtDate(i.dueDate)}</td><td className="tnum py-2 text-right">{pkr(i.amount)}</td><td className="tnum py-2 text-right">{i.paidAmount ? pkr(i.paidAmount) : "—"}</td><td className="py-2 pl-3"><StatusBadge tone={TONE[st]}>{LABEL[st]}</StatusBadge></td></tr>; })}
                </tbody>
              </table>
            </div>
            <button className="mt-2 text-xs text-primary hover:underline" onClick={() => setAll({ ...all, [b.id]: !all[b.id] })}>{all[b.id] ? "Show only what's left" : `Show all ${b.installments.length} instalments`}</button>
            </>}
          </PortalCard>
        );
      })}
      {pay && <PortalPayDialog open onOpenChange={(o) => !o && setPay(null)} title={`Plot ${plotNo(data.bookings.find((b) => b.id === pay.bookingId)!.plotId)} instalments`} amount={pay.amount} reference={`${pay.bookingId}-${pay.amount}`} onPaid={paid} />}
    </div>
  );
}
