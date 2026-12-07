"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { Printer } from "lucide-react";
import { useData } from "@/lib/store";
import { fmtDate, fmtDateTime, pkr } from "@/lib/format";
import { userName, voucherAmount } from "@/lib/selectors";
import { Empty, PageHeader, Panel, StatusBadge } from "@/components/common";
import { KeyValues, PrintDialog } from "@/components/kit";
import { ApprovalActions, StepTrail } from "@/components/shared";
import { VoucherDoc } from "@/components/print-docs";
import { Button } from "@/components/ui/button";
import { AccountTabs, V_STATUS, V_TYPE, sourceLink } from "../../tabs";

export default function VoucherPage() {
  const { id } = useParams<{ id: string }>();
  const data = useData();
  const [print, setPrint] = useState(false);
  const v = data.vouchers.find((x) => x.id === id);
  if (!v) return <Empty title="Voucher not found" />;
  const acc = Object.fromEntries(data.accounts.map((a) => [a.code, a.name]));
  const approval = data.approvals.find((a) => a.id === v.approvalId);
  const src = sourceLink(data, v.source);
  const bank = data.bankAccounts.find((b) => b.id === v.bankAccountId);
  const matched = data.bankStatement.find((l) => l.matchedVoucherId === v.id);
  const total = voucherAmount(v);

  return (
    <>
      <PageHeader title={`${V_TYPE[v.type]} voucher ${v.voucherNo}`} description={<>{fmtDate(v.date)} · <StatusBadge tone={V_STATUS[v.status].tone}>{V_STATUS[v.status].label}</StatusBadge></>} actions={<Button variant="outline" onClick={() => setPrint(true)}><Printer /> Print voucher</Button>} />
      <AccountTabs />
      {approval && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300/60 bg-amber-50 px-4 py-3 dark:border-amber-800 dark:bg-amber-950/30">
          <div className="text-sm"><div className="font-medium">Approval: {approval.title}</div><div className="mt-1"><StepTrail a={approval} /></div></div>
          {approval.status === "pending" && <ApprovalActions a={approval} size="sm" />}
        </div>
      )}
      <div className="grid gap-4 xl:grid-cols-[1fr_340px]">
        <Panel title="Entries" bodyClassName="p-0">
          <table className="w-full text-[13px]">
            <thead className="bg-muted/40 text-xs text-muted-foreground"><tr><th className="px-5 py-2 text-left font-medium">Account</th><th className="px-3 py-2 text-left font-medium">Sub-ledger</th><th className="px-3 py-2 text-right font-medium">Debit</th><th className="px-5 py-2 text-right font-medium">Credit</th></tr></thead>
            <tbody className="divide-y">
              {v.lines.map((l, i) => (
                <tr key={i}>
                  <td className="px-5 py-2"><span className="font-mono text-xs text-muted-foreground">{l.accountCode}</span> {acc[l.accountCode]}{l.memo && <div className="text-xs text-muted-foreground">{l.memo}</div>}</td>
                  <td className="px-3 py-2 text-muted-foreground">
                    {l.memberId && <Link className="text-primary hover:underline" href={`/members/${l.memberId}`}>{data.members.find((m) => m.id === l.memberId)?.name}</Link>}
                    {l.plotId && <> · <Link className="text-primary hover:underline" href={`/plots/${l.plotId}`}>{data.plots.find((p) => p.id === l.plotId)?.plotNo}</Link></>}
                    {l.landId && <Link className="text-primary hover:underline" href={`/land/${l.landId}`}>Khasra {data.land.find((p) => p.id === l.landId)?.khasraNo}</Link>}
                    {!l.memberId && !l.plotId && !l.landId && "—"}
                  </td>
                  <td className="tnum px-3 py-2 text-right">{l.debit ? pkr(l.debit) : ""}</td>
                  <td className="tnum px-5 py-2 text-right">{l.credit ? pkr(l.credit) : ""}</td>
                </tr>
              ))}
            </tbody>
            <tfoot className="border-t font-semibold"><tr><td className="px-5 py-2" colSpan={2}>Total</td><td className="tnum px-3 py-2 text-right">{pkr(total)}</td><td className="tnum px-5 py-2 text-right">{pkr(total)}</td></tr></tfoot>
          </table>
        </Panel>
        <Panel title="Details">
          <KeyValues cols={2} items={[
            ["Narration", <span key="n" className="col-span-2">{v.narration}</span>],
            ["Source", src ? <Link key="s" href={src.href} className="text-primary hover:underline">{src.label}</Link> : "Manual entry"],
            ["Payment mode", v.paymentMode ? v.paymentMode.replace("_", " ") : "—"],
            ["Instrument no.", v.instrumentNo ?? "—"],
            ["Bank", bank ? `${bank.bank} ${bank.accountNo}` : "—"],
            ["Bank reconciled", matched ? `Yes, ${fmtDate(matched.date)}` : v.bankAccountId ? "Not yet" : "—"],
            ["Prepared by", userName(data, v.createdBy)],
            ["Created", fmtDateTime(v.createdAt)],
          ]} />
        </Panel>
      </div>
      <PrintDialog open={print} onOpenChange={setPrint} title={v.voucherNo}><VoucherDoc d={data} v={v} /></PrintDialog>
    </>
  );
}
