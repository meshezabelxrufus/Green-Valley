"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Plus, Trash2 } from "lucide-react";
import { useData, useStore } from "@/lib/store";
import { pkr } from "@/lib/format";
import { DEMO_TODAY, VOUCHER_APPROVAL_THRESHOLD } from "@/lib/config";
import { createManualVoucher, cr, dr } from "@/lib/actions";
import type { VoucherLine, VoucherType } from "@/lib/types";
import { PageHeader, Panel } from "@/components/common";
import { Field, Select, TextInput } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { AccountTabs, V_TYPE } from "../../tabs";

type Row = { code: string; debit: string; credit: string; memo: string };
const CASH = ["1110", "1120", "1130", "1140"];

export default function NewVoucherPage() {
  const data = useData();
  const update = useStore((s) => s.update);
  const userId = useStore((s) => s.userId);
  const router = useRouter();
  const [type, setType] = useState<VoucherType>("PV");
  const [date, setDate] = useState(DEMO_TODAY);
  const [narration, setNarration] = useState("");
  const [bankGl, setBankGl] = useState("1120");
  const [mode, setMode] = useState<"cash" | "cheque" | "bank_transfer" | "pay_order">("cheque");
  const [instrument, setInstrument] = useState("");
  const [rows, setRows] = useState<Row[]>([{ code: "5140", debit: "", credit: "", memo: "" }]);
  const [err, setErr] = useState<string>();
  const leaves = data.accounts.filter((a) => !a.isGroup);
  const opts = (filter: (code: string) => boolean = () => true) => leaves.filter((a) => filter(a.code)).map((a) => <option key={a.code} value={a.code}>{a.code} · {a.name}</option>);

  // For PV/RV the user enters one side; the bank line balances it automatically.
  const side = type === "PV" ? "debit" : type === "RV" ? "credit" : null;
  const totalDr = rows.reduce((s, r) => s + Number(r.debit || 0), 0);
  const totalCr = rows.reduce((s, r) => s + Number(r.credit || 0), 0);
  const total = side === "debit" ? totalDr : side === "credit" ? totalCr : totalDr;
  const balanced = side ? total > 0 : totalDr > 0 && totalDr === totalCr;
  const bankBal = (() => { let b = 0; for (const v of data.vouchers) if (v.status === "posted") for (const l of v.lines) if (l.accountCode === bankGl) b += l.debit - l.credit; return b; })();

  const save = () => {
    if (narration.trim().length < 5) return setErr("Write a narration that explains the entry");
    if (!balanced) return setErr(side ? "Enter an amount" : "Debits and credits must be equal");
    if (type === "PV" && total > bankBal) return setErr(`Not enough money in this account (balance ${pkr(bankBal)})`);
    const lines: VoucherLine[] = rows.filter((r) => Number(r.debit) || Number(r.credit)).map((r) => ({ accountCode: r.code, debit: Number(r.debit || 0), credit: Number(r.credit || 0), memo: r.memo || undefined }));
    if (type === "PV") lines.push(cr(bankGl, total));
    if (type === "RV") lines.unshift(dr(bankGl, total));
    const bank = data.bankAccounts.find((b) => b.glCode === bankGl);
    let id = "", status = "";
    update((d) => {
      const v = createManualVoucher(d, { type, date, narration, lines, createdBy: userId, ...(side ? { paymentMode: mode, instrumentNo: instrument || undefined, bankAccountId: bank?.id } : {}) }, userId);
      id = v.id; status = v.status;
    }, { action: "Created", entity: "voucher", entityId: "new", summary: `${type} — ${narration}`, newValue: pkr(total) });
    toast.success(status === "posted" ? "Voucher posted" : "Voucher sent for approval", { description: status === "posted" ? "The ledger and reports are updated." : `Amounts of ${pkr(VOUCHER_APPROVAL_THRESHOLD)} and above need Checker and Approver sign-off.` });
    router.push(`/accounts/vouchers/${id}`);
  };

  const setRow = (i: number, patch: Partial<Row>) => setRows(rows.map((r, k) => (k === i ? { ...r, ...patch } : r)));

  return (
    <>
      <PageHeader title="New voucher" description="Manual entries for expenses, adjustments and other receipts." actions={<><Button variant="outline" onClick={() => router.back()}>Cancel</Button><Button onClick={save}>{total >= VOUCHER_APPROVAL_THRESHOLD ? "Send for approval" : "Post voucher"}</Button></>} />
      <AccountTabs />
      <div className="space-y-4">
        <Panel>
          <div className="mb-4 flex gap-1 rounded-lg bg-muted p-1 sm:w-fit">
            {(["PV", "RV", "JV"] as VoucherType[]).map((t) => (
              <button key={t} onClick={() => { setType(t); setRows([{ code: t === "PV" ? "5140" : t === "RV" ? "4160" : "5180", debit: "", credit: "", memo: "" }, ...(t === "JV" ? [{ code: "1110", debit: "", credit: "", memo: "" }] : [])]); }} className={cn("flex-1 rounded-md px-4 py-1.5 text-sm", type === t ? "bg-card font-medium shadow-sm" : "text-muted-foreground")}>{V_TYPE[t]} ({t})</button>
            ))}
          </div>
          <div className="grid gap-3 sm:grid-cols-4">
            <Field label="Date"><TextInput type="date" value={date} max={DEMO_TODAY} onChange={(e) => setDate(e.target.value)} /></Field>
            <Field label="Narration" className="sm:col-span-3"><TextInput value={narration} placeholder={type === "PV" ? "e.g. Repair of tubewell motor, Block C" : "Describe the entry"} onChange={(e) => setNarration(e.target.value)} /></Field>
            {side && <>
              <Field label={type === "PV" ? "Paid from" : "Deposited to"} hint={`Balance ${pkr(bankBal)}`}><Select value={bankGl} onChange={setBankGl}>{opts((c) => CASH.includes(c))}</Select></Field>
              <Field label="Mode"><Select value={mode} onChange={(v) => setMode(v as "cash")}><option value="cash">Cash</option><option value="cheque">Cheque</option><option value="bank_transfer">Bank transfer</option><option value="pay_order">Pay order</option></Select></Field>
              <Field label="Cheque / reference no."><TextInput value={instrument} onChange={(e) => setInstrument(e.target.value)} /></Field>
            </>}
          </div>
        </Panel>
        <Panel title="Lines" action={<Button size="sm" variant="outline" onClick={() => setRows([...rows, { code: leaves[0].code, debit: "", credit: "", memo: "" }])}><Plus /> Add line</Button>} bodyClassName="p-0">
          <table className="w-full text-[13px]">
            <thead className="bg-muted/40 text-xs text-muted-foreground"><tr><th className="px-5 py-2 text-left font-medium">Account</th><th className="px-3 py-2 text-left font-medium">Memo</th>{side !== "credit" && <th className="w-40 px-3 py-2 text-right font-medium">Debit</th>}{side !== "debit" && <th className="w-40 px-3 py-2 text-right font-medium">Credit</th>}<th className="w-12" /></tr></thead>
            <tbody className="divide-y">
              {rows.map((r, i) => (
                <tr key={i}>
                  <td className="px-5 py-2"><Select value={r.code} onChange={(v) => setRow(i, { code: v })}>{opts((c) => !side || !CASH.includes(c))}</Select></td>
                  <td className="px-3 py-2"><TextInput value={r.memo} onChange={(e) => setRow(i, { memo: e.target.value })} /></td>
                  {side !== "credit" && <td className="px-3 py-2"><TextInput type="number" min={0} className="text-right" value={r.debit} onChange={(e) => setRow(i, { debit: e.target.value, credit: "" })} /></td>}
                  {side !== "debit" && <td className="px-3 py-2"><TextInput type="number" min={0} className="text-right" value={r.credit} onChange={(e) => setRow(i, { credit: e.target.value, debit: "" })} /></td>}
                  <td className="pr-3"><Button variant="ghost" size="icon" aria-label="Remove line" disabled={rows.length < 2} onClick={() => setRows(rows.filter((_, k) => k !== i))}><Trash2 /></Button></td>
                </tr>
              ))}
              {side && (
                <tr className="bg-muted/30 text-muted-foreground">
                  <td className="px-5 py-2">{bankGl} · {leaves.find((a) => a.code === bankGl)?.name}</td>
                  <td className="px-3 py-2 text-xs">Balancing line, added automatically</td>
                  <td className="tnum px-3 py-2 text-right">{pkr(total)}</td>
                  <td />
                </tr>
              )}
            </tbody>
            <tfoot className="border-t">
              <tr className="font-semibold">
                <td className="px-5 py-2" colSpan={2}>{!side && (balanced ? <span className="text-emerald-700 dark:text-emerald-400">Balanced</span> : <span className="text-red-600 dark:text-red-400">Out of balance by {pkr(Math.abs(totalDr - totalCr))}</span>)}</td>
                {side ? <td className="tnum px-3 py-2 text-right">{pkr(total)}</td> : <><td className="tnum px-3 py-2 text-right">{pkr(totalDr)}</td><td className="tnum px-3 py-2 text-right">{pkr(totalCr)}</td></>}
                <td />
              </tr>
            </tfoot>
          </table>
        </Panel>
        {err && <p className="text-sm text-red-600 dark:text-red-400">{err}</p>}
        {total >= VOUCHER_APPROVAL_THRESHOLD && <p className="text-sm text-amber-700 dark:text-amber-300">This voucher is {pkr(VOUCHER_APPROVAL_THRESHOLD)} or more, so it will wait for Checker and Approver before it posts.</p>}
      </div>
    </>
  );
}
