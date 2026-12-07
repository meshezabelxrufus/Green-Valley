"use client";

import { useState } from "react";
import { Printer } from "lucide-react";
import { useData } from "@/lib/store";
import { usePortal } from "@/lib/portal";
import { fmtDate, pkr } from "@/lib/format";
import { memberLedger } from "@/lib/selectors";
import { PrintDialog } from "@/components/kit";
import { StatementDoc } from "@/components/print-docs";
import { PortalCard } from "@/components/portal";
import { Button } from "@/components/ui/button";

export default function PortalStatement() {
  const data = useData();
  const memberId = usePortal((s) => s.memberId)!;
  const m = data.members.find((x) => x.id === memberId)!;
  const [print, setPrint] = useState(false);
  const rows = memberLedger(data, memberId);
  const charged = rows.reduce((s, r) => s + r.debit, 0), paid = rows.reduce((s, r) => s + r.credit, 0);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3"><h1 className="text-xl font-semibold">Statement of account</h1><Button variant="outline" onClick={() => setPrint(true)}><Printer /> Print / save PDF</Button></div>
      <div className="grid grid-cols-3 gap-3">
        <PortalCard><div className="text-xs text-muted-foreground">Charged</div><div className="tnum mt-1 text-lg font-semibold">{pkr(charged)}</div></PortalCard>
        <PortalCard><div className="text-xs text-muted-foreground">Paid</div><div className="tnum mt-1 text-lg font-semibold">{pkr(paid)}</div></PortalCard>
        <PortalCard><div className="text-xs text-muted-foreground">Balance payable</div><div className="tnum mt-1 text-lg font-semibold">{pkr(charged - paid)}</div></PortalCard>
      </div>
      <PortalCard>
        {rows.length === 0 ? <p className="text-sm text-muted-foreground">No transactions yet.</p> : (
          <div className="max-h-[560px] overflow-auto">
            <table className="w-full text-[13px]">
              <thead className="sticky top-0 bg-card text-xs text-muted-foreground"><tr className="border-b"><th className="py-2 text-left font-medium">Date</th><th className="py-2 text-left font-medium">Description</th><th className="py-2 text-right font-medium">Charged</th><th className="py-2 text-right font-medium">Paid</th><th className="py-2 text-right font-medium">Balance</th></tr></thead>
              <tbody className="divide-y">{[...rows].reverse().map((r, i) => <tr key={i}><td className="whitespace-nowrap py-2 pr-3">{fmtDate(r.date)}</td><td className="py-2 pr-3"><div className="line-clamp-1">{r.narration}</div><div className="text-xs text-muted-foreground">{r.voucherNo} · {r.account}</div></td><td className="tnum py-2 text-right">{r.debit ? pkr(r.debit) : ""}</td><td className="tnum py-2 text-right">{r.credit ? pkr(r.credit) : ""}</td><td className="tnum py-2 text-right font-medium">{pkr(r.balance)}</td></tr>)}</tbody>
            </table>
          </div>
        )}
      </PortalCard>
      <PrintDialog open={print} onOpenChange={setPrint} title="Statement of account"><StatementDoc d={data} m={m} /></PrintDialog>
    </div>
  );
}
