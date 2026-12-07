"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Link2, Unlink, Wand2, FilePlus2 } from "lucide-react";
import { useData, useStore } from "@/lib/store";
import { DEMO_TODAY } from "@/lib/config";
import { daysBetween, fmtDate, pkr } from "@/lib/format";
import { accountBalances } from "@/lib/selectors";
import { createManualVoucher, cr, dr } from "@/lib/actions";
import type { BankStatementLine, Voucher } from "@/lib/types";
import { Empty, PageHeader, Panel, StatusBadge } from "@/components/common";
import { DataTable, NativeSelect, type Column } from "@/components/data-table";
import { Field, MiniStat, Select } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AccountTabs } from "../tabs";

const amountOf = (l: BankStatementLine) => l.credit || l.debit;

function candidates(vouchers: Voucher[], gl: string, line: BankStatementLine, used: Set<string>) {
  return vouchers.filter((v) => {
    if (v.status !== "posted" || used.has(v.id)) return false;
    const vl = v.lines.find((x) => x.accountCode === gl);
    if (!vl) return false;
    const amt = line.credit ? vl.debit : vl.credit;
    return amt === amountOf(line) && Math.abs(daysBetween(v.date, line.date)) <= 5;
  });
}

export default function BankPage() {
  const data = useData();
  const update = useStore((s) => s.update);
  const userId = useStore((s) => s.userId);
  const [bankId, setBankId] = useState("ba1");
  const [line, setLine] = useState<BankStatementLine>();
  const [post, setPost] = useState<BankStatementLine>();
  const [postGl, setPostGl] = useState("4160");
  const bank = data.bankAccounts.find((b) => b.id === bankId)!;
  const lines = data.bankStatement.filter((l) => l.bankAccountId === bankId);
  const used = useMemo(() => new Set(data.bankStatement.map((l) => l.matchedVoucherId).filter(Boolean) as string[]), [data.bankStatement]);
  const book = accountBalances(data)[bank.glCode] ?? 0;
  const unmatched = lines.filter((l) => !l.matchedVoucherId);
  const vNo = useMemo(() => Object.fromEntries(data.vouchers.map((v) => [v.id, v.voucherNo])), [data.vouchers]);

  const setMatch = (lineId: string, voucherId?: string) => update((d) => { d.bankStatement.find((l) => l.id === lineId)!.matchedVoucherId = voucherId; }, { action: "Updated", entity: "voucher", entityId: voucherId ?? lineId, summary: voucherId ? `Bank line matched to ${vNo[voucherId]}` : "Bank line unmatched" });

  const autoMatch = () => {
    let n = 0;
    update((d) => {
      const taken = new Set(d.bankStatement.map((l) => l.matchedVoucherId).filter(Boolean) as string[]);
      for (const l of d.bankStatement) {
        if (l.bankAccountId !== bankId || l.matchedVoucherId) continue;
        const c = candidates(d.vouchers, bank.glCode, l, taken);
        if (c.length) { l.matchedVoucherId = c[0].id; taken.add(c[0].id); n++; }
      }
    }, { action: "Updated", entity: "voucher", entityId: bankId, summary: `Auto-matched bank statement (${bank.bank})` });
    toast.success(n ? `${n} lines matched` : "Nothing more to match automatically", { description: n ? "Matched on amount and date within 5 days." : "The remaining lines need a voucher or a manual match." });
  };

  const postVoucher = () => {
    if (!post) return;
    let vid = "";
    update((d) => {
      const amt = amountOf(post);
      const v = createManualVoucher(d, {
        type: post.credit ? "RV" : "PV", date: post.date, narration: `${post.description} (bank statement ${post.reference})`,
        lines: post.credit ? [dr(bank.glCode, amt), cr(postGl, amt)] : [dr(postGl, amt), cr(bank.glCode, amt)],
        bankAccountId: bank.id, paymentMode: "bank_transfer", instrumentNo: post.reference, createdBy: userId,
      }, userId);
      vid = v.id;
      if (v.status === "posted") d.bankStatement.find((l) => l.id === post.id)!.matchedVoucherId = v.id;
    }, { action: "Posted", entity: "voucher", entityId: "new", summary: `Voucher from bank line: ${post.description}`, newValue: pkr(amountOf(post)) });
    toast.success("Voucher posted and matched");
    setPost(undefined);
    void vid;
  };

  const columns: Column<BankStatementLine>[] = [
    { key: "date", header: "Date", cell: (l) => fmtDate(l.date), sort: (l) => l.date },
    { key: "desc", header: "Description", cell: (l) => <div><div>{l.description}</div><div className="font-mono text-[11px] text-muted-foreground">{l.reference}</div></div>, csv: (l) => l.description },
    { key: "in", header: "Money in", cell: (l) => (l.credit ? pkr(l.credit) : ""), sort: (l) => l.credit, align: "right" },
    { key: "out", header: "Money out", cell: (l) => (l.debit ? pkr(l.debit) : ""), sort: (l) => l.debit, align: "right" },
    { key: "match", header: "Matched to", cell: (l) => (l.matchedVoucherId ? <Link onClick={(e) => e.stopPropagation()} className="font-mono text-xs text-primary hover:underline" href={`/accounts/vouchers/${l.matchedVoucherId}`}>{vNo[l.matchedVoucherId]}</Link> : <StatusBadge tone="warning">Unmatched</StatusBadge>), csv: (l) => (l.matchedVoucherId ? vNo[l.matchedVoucherId] : "") },
    {
      key: "act", header: "", cell: (l) => l.matchedVoucherId
        ? <Button size="xs" variant="ghost" onClick={() => setMatch(l.id)}><Unlink /> Unmatch</Button>
        : candidates(data.vouchers, bank.glCode, l, used).length
          ? <Button size="xs" variant="outline" onClick={() => setLine(l)}><Link2 /> Match</Button>
          : <Button size="xs" variant="outline" onClick={() => { setPost(l); setPostGl(l.credit ? "4160" : "5180"); }}><FilePlus2 /> Post voucher</Button>,
    },
  ];

  return (
    <>
      <PageHeader title="Accounts" description="Tick the bank statement off against the books. Lines with no voucher can be posted from here." actions={<Button onClick={autoMatch} disabled={!unmatched.length}><Wand2 /> Auto-match</Button>} />
      <AccountTabs />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <NativeSelect value={bankId} onChange={setBankId} aria-label="Bank account">
          {data.bankAccounts.map((b) => <option key={b.id} value={b.id}>{b.bank} · {b.accountNo}</option>)}
        </NativeSelect>
        <span className="text-sm text-muted-foreground">{bank.title} · IBAN {bank.iban}</span>
      </div>
      {lines.length === 0 ? <Panel><Empty title="No statement imported for this account" hint="In the live system the monthly statement is imported from the bank's CSV. The demo includes HBL's statement." /></Panel> : <>
        <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
          <MiniStat label="Balance per books" value={pkr(book)} sub={`GL ${bank.glCode} at ${fmtDate(DEMO_TODAY)}`} />
          <MiniStat label="Statement lines" value={lines.length} sub={`${fmtDate(lines[0].date)} to ${fmtDate(lines.at(-1)!.date)}`} />
          <MiniStat label="Matched" value={`${lines.length - unmatched.length}`} sub={`${Math.round(((lines.length - unmatched.length) / lines.length) * 100)}% reconciled`} tone="good" />
          <MiniStat label="Unmatched" value={unmatched.length} sub={`${pkr(unmatched.reduce((s, l) => s + l.credit - l.debit, 0))} net`} tone={unmatched.length ? "critical" : undefined} />
        </div>
        <DataTable rows={lines} columns={columns} search={(l) => `${l.description} ${l.reference}`} initialSort={{ key: "date", dir: "desc" }} exportName="bank-reconciliation"
          filters={[{ key: "m", label: "Status", options: [{ value: "unmatched", label: "Unmatched" }, { value: "matched", label: "Matched" }], test: (l, v) => (v === "matched" ? !!l.matchedVoucherId : !l.matchedVoucherId) }]}
          initialFilters={{ m: "unmatched" }} />
      </>}

      <Dialog open={!!line} onOpenChange={(o) => !o && setLine(undefined)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Match bank line</DialogTitle><DialogDescription>{line && `${fmtDate(line.date)} · ${line.description} · ${pkr(amountOf(line))}`}</DialogDescription></DialogHeader>
          <ul className="divide-y rounded-lg border">
            {line && candidates(data.vouchers, bank.glCode, line, used).map((v) => (
              <li key={v.id} className="flex items-center justify-between gap-3 px-3 py-2 text-[13px]">
                <div className="min-w-0"><div className="font-mono text-xs">{v.voucherNo} · {fmtDate(v.date)}</div><div className="truncate text-muted-foreground">{v.narration}</div></div>
                <Button size="xs" onClick={() => { setMatch(line.id, v.id); setLine(undefined); toast.success(`Matched to ${v.voucherNo}`); }}>Match</Button>
              </li>
            ))}
          </ul>
        </DialogContent>
      </Dialog>

      <Dialog open={!!post} onOpenChange={(o) => !o && setPost(undefined)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Post a voucher for this line</DialogTitle><DialogDescription>{post && `${fmtDate(post.date)} · ${post.description} · ${pkr(amountOf(post))} ${post.credit ? "in" : "out"}`}</DialogDescription></DialogHeader>
          <Field label={post?.credit ? "Credit to" : "Debit to"} hint="The bank side is added automatically.">
            <Select value={postGl} onChange={setPostGl}>
              {data.accounts.filter((a) => !a.isGroup && !["1110", "1120", "1130", "1140"].includes(a.code)).map((a) => <option key={a.code} value={a.code}>{a.code} · {a.name}</option>)}
            </Select>
          </Field>
          <DialogFooter><Button variant="outline" onClick={() => setPost(undefined)}>Cancel</Button><Button onClick={postVoucher}>Post and match</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
