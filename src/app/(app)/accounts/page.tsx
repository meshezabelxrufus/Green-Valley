"use client";

import Link from "next/link";
import { Plus } from "lucide-react";
import { useData } from "@/lib/store";
import { fmtDate, pkr } from "@/lib/format";
import { voucherAmount } from "@/lib/selectors";
import type { Voucher } from "@/lib/types";
import { PageHeader, StatusBadge } from "@/components/common";
import { DataTable, useUrlParam, type Column } from "@/components/data-table";
import { MiniStat } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { AccountTabs, V_STATUS, V_TYPE, partyOf, sourceLink } from "./tabs";
import { DEMO_TODAY } from "@/lib/config";

export default function VouchersPage() {
  const data = useData();
  const status = useUrlParam("status");
  const month = DEMO_TODAY.slice(0, 7);
  const thisMonth = data.vouchers.filter((v) => v.date.startsWith(month) && v.status === "posted");

  const columns: Column<Voucher>[] = [
    { key: "no", header: "Voucher", cell: (v) => <span className="font-mono text-xs font-medium">{v.voucherNo}</span>, sort: (v) => v.date + v.voucherNo, csv: (v) => v.voucherNo },
    { key: "date", header: "Date", cell: (v) => fmtDate(v.date), sort: (v) => v.date, csv: (v) => fmtDate(v.date) },
    { key: "type", header: "Type", cell: (v) => V_TYPE[v.type], sort: (v) => v.type, csv: (v) => v.type },
    { key: "narration", header: "Narration", cell: (v) => <span className="line-clamp-1 max-w-[360px]">{v.narration}</span>, csv: (v) => v.narration },
    { key: "party", header: "Party", cell: (v) => <span className="text-muted-foreground">{partyOf(data, v) || "—"}</span>, csv: (v) => partyOf(data, v) },
    { key: "src", header: "Source", cell: (v) => { const s = sourceLink(data, v.source); return s ? <Link onClick={(e) => e.stopPropagation()} href={s.href} className="text-primary hover:underline">{s.label}</Link> : "Manual"; }, csv: (v) => sourceLink(data, v.source)?.label ?? "Manual" },
    { key: "amount", header: "Amount", cell: (v) => <span className="tnum">{pkr(voucherAmount(v))}</span>, sort: voucherAmount, csv: (v) => String(voucherAmount(v)), align: "right" },
    { key: "status", header: "Status", cell: (v) => <StatusBadge tone={V_STATUS[v.status].tone}>{V_STATUS[v.status].label}</StatusBadge>, sort: (v) => v.status, csv: (v) => v.status },
  ];

  return (
    <>
      <PageHeader title="Accounts" description="Double-entry books. Every receipt, bill and land payment posts a voucher here." actions={<Button render={<Link href="/accounts/vouchers/new" />} nativeButton={false}><Plus /> New voucher</Button>} />
      <AccountTabs />
      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        <MiniStat label="Vouchers posted" value={data.vouchers.filter((v) => v.status === "posted").length.toLocaleString("en-PK")} />
        <MiniStat label="Receipts this month" value={pkr(thisMonth.filter((v) => v.type === "RV").reduce((s, v) => s + voucherAmount(v), 0))} sub={`${thisMonth.filter((v) => v.type === "RV").length} receipts`} />
        <MiniStat label="Payments this month" value={pkr(thisMonth.filter((v) => v.type === "PV").reduce((s, v) => s + voucherAmount(v), 0))} sub={`${thisMonth.filter((v) => v.type === "PV").length} payments`} />
        <MiniStat label="Awaiting approval" value={data.vouchers.filter((v) => v.status === "pending_approval").length} sub="Rs 50 lac and above" />
      </div>
      <DataTable
        rows={data.vouchers}
        columns={columns}
        search={(v) => `${v.voucherNo} ${v.narration} ${partyOf(data, v)} ${v.instrumentNo ?? ""}`}
        filters={[
          { key: "type", label: "Type", options: Object.entries(V_TYPE).map(([k, l]) => ({ value: k, label: l })), test: (v, x) => v.type === x },
          { key: "status", label: "Status", options: Object.entries(V_STATUS).map(([k, s]) => ({ value: k, label: s.label })), test: (v, x) => v.status === x },
          { key: "period", label: "Period", options: [{ value: "month", label: "This month" }, { value: "last30", label: "Last 30 days" }, { value: "year", label: "This year" }], test: (v, x) => (x === "month" ? v.date.startsWith(month) : x === "year" ? v.date.startsWith(DEMO_TODAY.slice(0, 4)) : v.date >= "2026-11-06") },
          { key: "src", label: "Source", options: [{ value: "booking", label: "Instalments" }, { value: "bill", label: "Bills" }, { value: "land", label: "Land" }, { value: "transfer", label: "Transfers" }, { value: "manual", label: "Manual" }], test: (v, x) => (x === "manual" ? !v.source : v.source?.kind === x) },
        ]}
        initialFilters={status ? { status } : undefined}
        initialSort={{ key: "no", dir: "desc" }}
        rowHref={(v) => `/accounts/vouchers/${v.id}`}
        exportName="vouchers"
      />
    </>
  );
}
