"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { HandCoins, Printer, Receipt } from "lucide-react";
import { useData, useStore } from "@/lib/store";
import { DEMO_TODAY } from "@/lib/config";
import { fmtDate, fmtMonth, pkr } from "@/lib/format";
import { accountBalances, memberName } from "@/lib/selectors";
import { receiveBill, type PaymentInput } from "@/lib/actions";
import type { Bill } from "@/lib/types";
import { PageHeader, StatusBadge } from "@/components/common";
import { DataTable, useUrlParam, type Column } from "@/components/data-table";
import { MiniStat, PrintDialog } from "@/components/kit";
import { PaymentFields } from "@/components/shared";
import { BillDoc } from "@/components/print-docs";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { BILL_STATUS, BillingTabs, billStatus } from "./tabs";

export default function BillsPage() {
  const data = useData();
  const update = useStore((s) => s.update);
  const userId = useStore((s) => s.userId);
  const qBill = useUrlParam("bill");
  const [openId, setOpenId] = useState<string>();
  const [print, setPrint] = useState(false);
  const [pay, setPay] = useState<PaymentInput>({ mode: "cash", bankGl: "1140" });
  useEffect(() => { if (qBill) setOpenId(qBill); }, [qBill]);
  const months = useMemo(() => [...new Set(data.bills.map((b) => b.month))].sort().reverse(), [data.bills]);
  const latest = months[0];
  const cur = data.bills.filter((b) => b.month === latest);
  const bill = data.bills.find((b) => b.id === openId);
  const late = bill && DEMO_TODAY > bill.dueDate && bill.status !== "paid" ? Math.round((bill.total * data.penaltyRule.latePct) / 100 / 10) * 10 : 0;
  const plotNo = (id: string) => data.plots.find((p) => p.id === id)?.plotNo ?? "";

  const columns: Column<Bill>[] = [
    { key: "no", header: "Bill", cell: (b) => <span className="font-mono text-xs">{b.billNo}</span>, sort: (b) => b.billNo, csv: (b) => b.billNo },
    { key: "month", header: "Month", cell: (b) => fmtMonth(b.month), sort: (b) => b.month, csv: (b) => b.month },
    { key: "plot", header: "Plot", cell: (b) => <Link onClick={(e) => e.stopPropagation()} href={`/plots/${b.plotId}`} className="font-medium text-primary hover:underline">{plotNo(b.plotId)}</Link>, sort: (b) => plotNo(b.plotId), csv: (b) => plotNo(b.plotId) },
    { key: "resident", header: "Resident", cell: (b) => memberName(data, b.memberId), sort: (b) => memberName(data, b.memberId) },
    { key: "due", header: "Due", cell: (b) => fmtDate(b.dueDate), sort: (b) => b.dueDate, csv: (b) => fmtDate(b.dueDate) },
    { key: "total", header: "Amount", cell: (b) => <span className="tnum">{pkr(b.total)}</span>, sort: (b) => b.total, csv: (b) => String(b.total), align: "right" },
    { key: "arrears", header: "Arrears", cell: (b) => (b.arrears ? <span className="tnum">{pkr(b.arrears)}</span> : "—"), sort: (b) => b.arrears, align: "right" },
    { key: "status", header: "Status", cell: (b) => { const s = billStatus(b); return <StatusBadge tone={BILL_STATUS[s].tone}>{BILL_STATUS[s].label}</StatusBadge>; }, sort: (b) => billStatus(b), csv: (b) => billStatus(b) },
  ];

  const submit = () => {
    if (!bill) return;
    let no = "";
    update((d) => { no = receiveBill(d, bill.id, pay, userId)?.voucherNo ?? ""; }, { action: "Posted", entity: "bill", entityId: bill.id, summary: `Bill ${bill.billNo} paid — plot ${plotNo(bill.plotId)}`, newValue: pkr(bill.total - bill.paidAmount + late) });
    toast.success(`Bill paid, receipt ${no} posted`);
  };

  return (
    <>
      <PageHeader title="Billing & Recovery" description="Monthly maintenance and utility bills for houses that have taken possession." actions={<Button render={<Link href="/billing/generate" />} nativeButton={false}><Receipt /> Generate bills</Button>} />
      <BillingTabs />
      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        <MiniStat label={`Billed for ${fmtMonth(latest)}`} value={pkr(cur.reduce((s, b) => s + b.total, 0))} sub={`${cur.length} bills`} />
        <MiniStat label="Collected" value={pkr(cur.filter((b) => b.status === "paid").reduce((s, b) => s + b.total, 0))} sub={`${cur.filter((b) => b.status === "paid").length} of ${cur.length} paid`} tone="good" />
        <MiniStat label="Unpaid bills" value={data.bills.filter((b) => b.status !== "paid").length} sub={`${data.bills.filter((b) => billStatus(b) === "overdue").length} past due date`} tone="critical" />
        <MiniStat label="Owed by residents" value={pkr(accountBalances(data)["1220"] ?? 0)} sub="Receivable on the books" />
      </div>
      <DataTable
        rows={data.bills}
        columns={columns}
        search={(b) => `${b.billNo} ${plotNo(b.plotId)} ${memberName(data, b.memberId)}`}
        filters={[
          { key: "month", label: "Month", options: months.map((m) => ({ value: m, label: fmtMonth(m) })), test: (b, v) => b.month === v },
          { key: "status", label: "Status", options: Object.entries(BILL_STATUS).map(([k, v]) => ({ value: k, label: v.label })), test: (b, v) => billStatus(b) === v },
        ]}
        initialSort={{ key: "no", dir: "desc" }}
        onRowClick={(b) => setOpenId(b.id)}
        exportName="bills"
      />
      <Dialog open={!!bill} onOpenChange={(o) => !o && setOpenId(undefined)}>
        {bill && (
          <DialogContent className="sm:max-w-lg">
            <DialogHeader>
              <DialogTitle>Bill {bill.billNo}</DialogTitle>
              <DialogDescription>{fmtMonth(bill.month)} · Plot {plotNo(bill.plotId)} · {memberName(data, bill.memberId)}</DialogDescription>
            </DialogHeader>
            <ul className="divide-y rounded-lg border text-[13px]">
              {bill.lines.map((l) => <li key={l.label} className="flex justify-between px-3 py-1.5"><span>{l.label}</span><span className="tnum">{pkr(l.amount)}</span></li>)}
              <li className="flex justify-between px-3 py-1.5 font-semibold"><span>Current charges</span><span className="tnum">{pkr(bill.total)}</span></li>
              {bill.arrears > 0 && <li className="flex justify-between px-3 py-1.5 text-muted-foreground"><span>Arrears (separate earlier bills)</span><span className="tnum">{pkr(bill.arrears)}</span></li>}
              {late > 0 && <li className="flex justify-between px-3 py-1.5 text-red-600 dark:text-red-400"><span>Late payment charge ({data.penaltyRule.latePct}%)</span><span className="tnum">{pkr(late)}</span></li>}
              {bill.penalty > 0 && <li className="flex justify-between px-3 py-1.5 text-muted-foreground"><span>Late charge paid</span><span className="tnum">{pkr(bill.penalty)}</span></li>}
            </ul>
            {bill.status === "paid" ? (
              <p className="text-sm">Paid on {fmtDate(bill.paidDate)}{bill.voucherId && <> · receipt <Link className="text-primary hover:underline" href={`/accounts/vouchers/${bill.voucherId}`}>{data.vouchers.find((v) => v.id === bill.voucherId)?.voucherNo}</Link></>}</p>
            ) : <PaymentFields pay={pay} setPay={setPay} />}
            <DialogFooter>
              <Button variant="outline" onClick={() => setPrint(true)}><Printer /> Print bill</Button>
              {bill.status !== "paid" && <Button onClick={submit}><HandCoins /> Receive {pkr(bill.total - bill.paidAmount + late)}</Button>}
            </DialogFooter>
          </DialogContent>
        )}
      </Dialog>
      <PrintDialog open={print} onOpenChange={setPrint} title="Bill">{bill && <BillDoc d={data} b={bill} />}</PrintDialog>
    </>
  );
}
