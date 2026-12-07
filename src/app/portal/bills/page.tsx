"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Printer } from "lucide-react";
import { useData, useStore } from "@/lib/store";
import { usePortal } from "@/lib/portal";
import { DEMO_TODAY } from "@/lib/config";
import { fmtDate, fmtMonth, pkr } from "@/lib/format";
import { receiveBill } from "@/lib/actions";
import { StatusBadge } from "@/components/common";
import { PrintDialog } from "@/components/kit";
import { BillDoc } from "@/components/print-docs";
import { PortalCard, PortalPayDialog } from "@/components/portal";
import { Button } from "@/components/ui/button";

export default function PortalBills() {
  const data = useData();
  const update = useStore((s) => s.update);
  const memberId = usePortal((s) => s.memberId)!;
  const [payId, setPayId] = useState<string>();
  const [printId, setPrintId] = useState<string>();
  const bills = data.bills.filter((b) => b.memberId === memberId).sort((a, b) => b.month.localeCompare(a.month) || b.billNo.localeCompare(a.billNo));
  const late = (b: (typeof bills)[number]) => (DEMO_TODAY > b.dueDate && b.status !== "paid" ? Math.round((b.total * data.penaltyRule.latePct) / 100 / 10) * 10 : 0);
  const payBill = bills.find((b) => b.id === payId);
  const plotNo = (id: string) => data.plots.find((p) => p.id === id)?.plotNo ?? "";

  const paid = (ref: string) => {
    if (!payBill) return "";
    let no = "";
    update((d) => { no = receiveBill(d, payBill.id, { mode: "bank_transfer", bankGl: "1140", instrumentNo: ref }, memberId)?.voucherNo ?? ""; }, { action: "Posted", entity: "bill", entityId: payBill.id, summary: `Bill ${payBill.billNo} paid via resident portal (1Bill ${ref})`, newValue: pkr(payBill.total - payBill.paidAmount + late(payBill)), by: memberId });
    toast.success("Bill paid", { description: `Receipt ${no}` });
    return no;
  };

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">Maintenance & utility bills</h1>
      {bills.length === 0 ? <PortalCard><p className="text-sm text-muted-foreground">Monthly bills start the month after you take possession of your plot.</p></PortalCard> : (
        <div className="space-y-3">
          {bills.map((b) => {
            const overdue = b.status !== "paid" && b.dueDate < DEMO_TODAY;
            const due = b.total - b.paidAmount + late(b);
            return (
              <PortalCard key={b.id}>
                <div className="flex flex-wrap items-center gap-3">
                  <div className="min-w-36 flex-1"><div className="font-semibold">{fmtMonth(b.month)}</div><div className="text-xs text-muted-foreground">Plot {plotNo(b.plotId)} · {b.billNo}</div></div>
                  <div className="text-sm text-muted-foreground">{b.lines.map((l) => l.label.split(" (")[0]).join(", ")}</div>
                  <div className="text-right"><div className="tnum font-semibold">{pkr(b.status === "paid" ? b.total + b.penalty : due)}</div><div className="text-xs text-muted-foreground">{b.status === "paid" ? `Paid ${fmtDate(b.paidDate)}` : `Due ${fmtDate(b.dueDate)}${late(b) ? ` · incl. ${pkr(late(b))} late charge` : ""}`}</div></div>
                  <StatusBadge tone={b.status === "paid" ? "good" : overdue ? "critical" : "warning"}>{b.status === "paid" ? "Paid" : overdue ? "Overdue" : "Unpaid"}</StatusBadge>
                  <div className="flex gap-2">
                    <Button size="sm" variant="outline" onClick={() => setPrintId(b.id)} aria-label="View bill"><Printer /> Bill</Button>
                    {b.status !== "paid" && <Button size="sm" onClick={() => setPayId(b.id)}>Pay</Button>}
                  </div>
                </div>
              </PortalCard>
            );
          })}
        </div>
      )}
      {payBill && <PortalPayDialog open onOpenChange={(o) => !o && setPayId(undefined)} title={`${fmtMonth(payBill.month)} bill · plot ${plotNo(payBill.plotId)}`} amount={payBill.total - payBill.paidAmount + late(payBill)} reference={payBill.billNo} onPaid={paid} />}
      <PrintDialog open={!!printId} onOpenChange={(o) => !o && setPrintId(undefined)} title="Bill">{printId && <BillDoc d={data} b={bills.find((b) => b.id === printId)!} />}</PrintDialog>
    </div>
  );
}
