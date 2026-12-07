"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Printer } from "lucide-react";
import { useData } from "@/lib/store";
import { DEMO_TODAY } from "@/lib/config";
import { fmtDate, pkr } from "@/lib/format";
import { accountBalances } from "@/lib/selectors";
import type { Account, DemoData } from "@/lib/types";
import { PageHeader, Panel } from "@/components/common";
import { useUrlParam, downloadCsv } from "@/components/data-table";
import { Field, Letterhead, PrintDialog, PrintTable, Select, Signatures, TextInput } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { AccountTabs } from "../tabs";

type Tab = "tb" | "pl" | "bs" | "gl" | "day";
const TABS: { id: Tab; label: string }[] = [
  { id: "tb", label: "Trial balance" }, { id: "pl", label: "Income statement" }, { id: "bs", label: "Balance sheet" }, { id: "gl", label: "General ledger" }, { id: "day", label: "Day book" },
];
const FY_START = "2026-07-01";
type Table = { head: string[]; rows: (string | number)[][]; foot?: string[]; bold?: Set<number>; links?: (string | null)[] };

function build(d: DemoData, tab: Tab, from: string, to: string, acct: string): { title: string; sub: string; table: Table } {
  const leaves = d.accounts.filter((a) => !a.isGroup);
  const name = (c: string) => d.accounts.find((a) => a.code === c)?.name ?? c;
  if (tab === "tb") {
    const bal = accountBalances(d, undefined, to);
    const rows = leaves.filter((a) => bal[a.code]).map((a) => [a.code, a.name, bal[a.code] > 0 ? pkr(bal[a.code]) : "", bal[a.code] < 0 ? pkr(-bal[a.code]) : ""]);
    const dr = leaves.reduce((s, a) => s + Math.max(0, bal[a.code] ?? 0), 0), cr = leaves.reduce((s, a) => s + Math.max(0, -(bal[a.code] ?? 0)), 0);
    return { title: "Trial Balance", sub: `As at ${fmtDate(to)}`, table: { head: ["Code", "Account", "Debit (Rs)", "Credit (Rs)"], rows, foot: ["", dr === cr ? "Totals — balanced" : "Totals — OUT OF BALANCE", pkr(dr), pkr(cr)], links: leaves.filter((a) => bal[a.code]).map((a) => a.code) } };
  }
  if (tab === "pl") {
    const bal = accountBalances(d, from, to);
    const inc = leaves.filter((a) => a.type === "income"), exp = leaves.filter((a) => a.type === "expense");
    const ti = inc.reduce((s, a) => s - (bal[a.code] ?? 0), 0), te = exp.reduce((s, a) => s + (bal[a.code] ?? 0), 0);
    const rows: (string | number)[][] = [["", "Income", ""], ...inc.map((a) => [a.code, a.name, pkr(-(bal[a.code] ?? 0))]), ["", "Total income", pkr(ti)], ["", "Expenses", ""], ...exp.map((a) => [a.code, a.name, pkr(bal[a.code] ?? 0)]), ["", "Total expenses", pkr(te)]];
    return { title: "Income Statement", sub: `${fmtDate(from)} to ${fmtDate(to)}`, table: { head: ["Code", "Account", "Amount (Rs)"], rows, foot: ["", ti - te >= 0 ? "Surplus for the period" : "Deficit for the period", pkr(ti - te)], bold: new Set([0, inc.length + 1, inc.length + 2, rows.length - 1]) } };
  }
  if (tab === "bs") {
    const bal = accountBalances(d, undefined, to);
    const sec = (type: Account["type"], sign: number) => leaves.filter((a) => a.type === type && bal[a.code]).map((a) => [a.code, a.name, pkr(sign * bal[a.code])]);
    const sum = (type: Account["type"], sign: number) => leaves.filter((a) => a.type === type).reduce((s, a) => s + sign * (bal[a.code] ?? 0), 0);
    const profit = sum("income", -1) - sum("expense", 1);
    const A = sec("asset", 1), L = sec("liability", -1), E = sec("equity", -1);
    const rows: (string | number)[][] = [["", "Assets", ""], ...A, ["", "Total assets", pkr(sum("asset", 1))], ["", "Liabilities", ""], ...L, ["", "Total liabilities", pkr(sum("liability", -1))], ["", "Equity", ""], ...E, ["", "Accumulated surplus (income less expenses)", pkr(profit)], ["", "Total equity", pkr(sum("equity", -1) + profit)]];
    const bold = new Set([0, A.length + 1, A.length + 2, A.length + L.length + 3, A.length + L.length + 4, rows.length - 1]);
    return { title: "Balance Sheet", sub: `As at ${fmtDate(to)}`, table: { head: ["Code", "Account", "Amount (Rs)"], rows, foot: ["", "Total liabilities and equity", pkr(sum("liability", -1) + sum("equity", -1) + profit)], bold } };
  }
  if (tab === "gl") {
    const opening = accountBalances(d, undefined, from <= "0000" ? undefined : prevDay(from))[acct] ?? 0;
    let run = opening;
    const rows: (string | number)[][] = [["", "", "Opening balance", "", "", pkr(opening)]];
    const links: (string | null)[] = [null];
    for (const v of d.vouchers) {
      if (v.status !== "posted" || v.date < from || v.date > to) continue;
      for (const l of v.lines) if (l.accountCode === acct) { run += l.debit - l.credit; rows.push([fmtDate(v.date), v.voucherNo, v.narration, l.debit ? pkr(l.debit) : "", l.credit ? pkr(l.credit) : "", pkr(run)]); links.push(v.id); }
    }
    return { title: `General Ledger — ${acct} ${name(acct)}`, sub: `${fmtDate(from)} to ${fmtDate(to)} · ${rows.length - 1} entries`, table: { head: ["Date", "Voucher", "Narration", "Debit (Rs)", "Credit (Rs)", "Balance (Rs)"], rows, foot: ["", "", "Closing balance", "", "", pkr(run)], links } };
  }
  const vs = d.vouchers.filter((v) => v.status === "posted" && v.date >= from && v.date <= to).sort((a, b) => a.date.localeCompare(b.date) || a.voucherNo.localeCompare(b.voucherNo));
  const rows: (string | number)[][] = [], links: (string | null)[] = [];
  let tot = 0;
  for (const v of vs) for (const l of v.lines) { rows.push([fmtDate(v.date), v.voucherNo, `${l.accountCode} ${name(l.accountCode)}`, l.debit ? pkr(l.debit) : "", l.credit ? pkr(l.credit) : ""]); links.push(v.id); tot += l.debit; }
  return { title: "Day Book", sub: `${fmtDate(from)} to ${fmtDate(to)} · ${vs.length} vouchers`, table: { head: ["Date", "Voucher", "Account", "Debit (Rs)", "Credit (Rs)"], rows, foot: ["", "", "Totals", pkr(tot), pkr(tot)], links } };
}
function prevDay(iso: string) { const t = new Date(iso + "T00:00:00Z"); t.setUTCDate(t.getUTCDate() - 1); return t.toISOString().slice(0, 10); }

export default function ReportsPage() {
  const data = useData();
  const qTab = useUrlParam("tab"), qAcct = useUrlParam("acct");
  const [tab, setTab] = useState<Tab>("tb");
  const [from, setFrom] = useState(FY_START);
  const [to, setTo] = useState(DEMO_TODAY);
  const [acct, setAcct] = useState("1120");
  const [print, setPrint] = useState(false);
  useEffect(() => { if (qTab) setTab(qTab as Tab); if (qAcct) setAcct(qAcct); }, [qTab, qAcct]);
  useEffect(() => { if (tab === "day") { setFrom(DEMO_TODAY); setTo(DEMO_TODAY); } else if (from === DEMO_TODAY) setFrom(FY_START); }, [tab]); // eslint-disable-line react-hooks/exhaustive-deps
  const r = useMemo(() => build(data, tab, from, to, acct), [data, tab, from, to, acct]);
  const t = r.table;
  const limit = 400;
  const linkCol = tab === "gl" || tab === "day" ? 1 : -1;

  return (
    <>
      <PageHeader title="Accounts" description="Financial reports straight from the posted vouchers." actions={<>
        <Button variant="outline" onClick={() => downloadCsv(`${r.title.toLowerCase().replace(/\W+/g, "-")}.csv`, [t.head, ...t.rows.map((x) => x.map(String)), ...(t.foot ? [t.foot] : [])])}>Export CSV</Button>
        <Button onClick={() => setPrint(true)}><Printer /> Print</Button>
      </>} />
      <AccountTabs />
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <div className="flex gap-1 rounded-lg bg-muted p-1">
          {TABS.map((x) => <button key={x.id} onClick={() => setTab(x.id)} className={cn("rounded-md px-3 py-1.5 text-sm", tab === x.id ? "bg-card font-medium shadow-sm" : "text-muted-foreground hover:text-foreground")}>{x.label}</button>)}
        </div>
        {tab !== "tb" && tab !== "bs" && <Field label="From"><TextInput type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} /></Field>}
        <Field label={tab === "tb" || tab === "bs" ? "As at" : "To"}><TextInput type="date" value={to} max={DEMO_TODAY} onChange={(e) => setTo(e.target.value)} /></Field>
        {tab === "gl" && <Field label="Account" className="min-w-72"><Select value={acct} onChange={setAcct}>{data.accounts.filter((a) => !a.isGroup).map((a) => <option key={a.code} value={a.code}>{a.code} · {a.name}</option>)}</Select></Field>}
      </div>
      <Panel title={r.title} description={r.sub} bodyClassName="p-0 max-h-[640px] overflow-auto">
        <table className="w-full text-[13px]">
          <thead className="sticky top-0 bg-card text-xs text-muted-foreground shadow-[0_1px_0_var(--border)]"><tr>{t.head.map((h, i) => <th key={i} className={cn("px-4 py-2 font-medium", h.includes("(Rs)") ? "text-right" : "text-left")}>{h}</th>)}</tr></thead>
          <tbody className="divide-y">
            {t.rows.slice(0, limit).map((row, i) => (
              <tr key={i} className={t.bold?.has(i) ? "bg-muted/30 font-semibold" : ""}>
                {row.map((c, j) => {
                  const isNum = t.head[j].includes("(Rs)");
                  const lk = t.links?.[i];
                  return <td key={j} className={cn("px-4 py-1.5", isNum && "tnum text-right", j === 0 && "whitespace-nowrap")}>
                    {j === linkCol && lk ? <Link href={`/accounts/vouchers/${lk}`} className="font-mono text-xs text-primary hover:underline">{c}</Link>
                      : tab === "tb" && j === 1 && lk ? <button className="hover:text-primary hover:underline" onClick={() => { setAcct(lk); setTab("gl"); }}>{c}</button>
                      : c}
                  </td>;
                })}
              </tr>
            ))}
            {t.rows.length > limit && <tr><td colSpan={t.head.length} className="px-4 py-3 text-center text-xs text-muted-foreground">Showing the first {limit} of {t.rows.length} rows. Export CSV or print for the full report.</td></tr>}
          </tbody>
          {t.foot && <tfoot className="sticky bottom-0 border-t bg-card font-semibold"><tr>{t.foot.map((c, j) => <td key={j} className={cn("px-4 py-2", t.head[j].includes("(Rs)") && "tnum text-right")}>{c}</td>)}</tr></tfoot>}
        </table>
      </Panel>
      <PrintDialog open={print} onOpenChange={setPrint} title={r.title}>
        <Letterhead title={r.title} refNo={r.sub} date={to} />
        <PrintTable head={t.head} rows={t.rows.map((x) => x.map(String))} foot={t.foot} />
        <Signatures labels={["Prepared by", "Finance Manager"]} />
      </PrintDialog>
    </>
  );
}
