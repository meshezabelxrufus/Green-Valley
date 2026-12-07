// Read-only calculations over the demo data. Everything here derives from the same
// records (vouchers, installments, bills), so every screen shows the same numbers.

import { DEMO_TODAY, MONTHLY_COLLECTION_TARGET } from "./config";
import { addDays, addMonths, daysBetween, monthKey, totalKanal } from "./format";
import type { BlockId, DemoData, Installment, LandStatus, PlotStatus, Voucher } from "./types";
import { LAND_STATUS_ORDER, PLOT_STATUS_ORDER } from "./status";

const CASH_GL = new Set(["1110", "1120", "1130", "1140"]);

export const voucherAmount = (v: Voucher) => v.lines.reduce((s, l) => s + l.debit, 0);

/** Money that came in on a receipt voucher (debits to cash/bank). */
export const receivedAmount = (v: Voucher) => v.lines.reduce((s, l) => s + (CASH_GL.has(l.accountCode) ? l.debit : 0), 0);

export type CollectionKind = "installments" | "bills" | "other";
export function collectionKind(v: Voucher): CollectionKind {
  if (v.source?.kind === "booking") return "installments";
  if (v.source?.kind === "bill") return "bills";
  return "other";
}

export function monthlyCollections(d: DemoData, months = 12) {
  const end = monthKey(DEMO_TODAY);
  const keys: string[] = [];
  for (let i = months - 1; i >= 0; i--) keys.push(monthKey(addMonths(`${end}-01`, -i)));
  const rows = Object.fromEntries(keys.map((k) => [k, { month: k, installments: 0, bills: 0, other: 0 }]));
  for (const v of d.vouchers) {
    if (v.type !== "RV" || v.status !== "posted") continue;
    const k = monthKey(v.date);
    if (!rows[k]) continue;
    rows[k][collectionKind(v)] += receivedAmount(v);
  }
  return keys.map((k) => ({ ...rows[k], total: rows[k].installments + rows[k].bills + rows[k].other }));
}

export function collectionsThisMonth(d: DemoData) {
  const rows = monthlyCollections(d, 2);
  const [prev, cur] = rows;
  const dayOfMonth = Number(DEMO_TODAY.slice(8, 10));
  const daysInMonth = new Date(Date.UTC(Number(DEMO_TODAY.slice(0, 4)), Number(DEMO_TODAY.slice(5, 7)), 0)).getUTCDate();
  return { current: cur.total, previous: prev.total, target: MONTHLY_COLLECTION_TARGET, dayOfMonth, daysInMonth };
}

export function plotCounts(d: DemoData) {
  const c: Record<PlotStatus, number> = { available: 0, reserved: 0, booked: 0, allotted: 0, possession: 0 };
  d.plots.forEach((p) => c[p.status]++);
  return { ...c, total: d.plots.length, sold: c.booked + c.allotted + c.possession };
}

export function plotStatusByBlock(d: DemoData) {
  const blocks: BlockId[] = ["A", "B", "C", "D", "E", "F"];
  return blocks.map((b) => {
    const row: Record<string, number | string> = { block: `Block ${b}` };
    PLOT_STATUS_ORDER.forEach((s) => (row[s] = 0));
    d.plots.filter((p) => p.block === b).forEach((p) => (row[p.status] = (row[p.status] as number) + 1));
    return row as { block: string } & Record<PlotStatus, number>;
  });
}

export function landSummary(d: DemoData) {
  const byStage = LAND_STATUS_ORDER.map((s) => {
    const parcels = d.land.filter((l) => l.status === s);
    return { status: s as LandStatus, parcels: parcels.length, kanal: parcels.reduce((a, l) => a + totalKanal(l.areaKanal, l.areaMarla), 0) };
  });
  const acquired = byStage.filter((s) => s.status === "acquired" || s.status === "mutation_done").reduce((a, s) => a + s.kanal, 0);
  const pipeline = byStage.filter((s) => s.status !== "acquired" && s.status !== "mutation_done").reduce((a, s) => a + s.kanal, 0);
  return { byStage, acquired, pipeline };
}

export interface OverdueItem {
  inst: Installment;
  bookingId: string;
  plotId: string;
  memberId: string;
  days: number;
}

export function overdueInstallments(d: DemoData): OverdueItem[] {
  const out: OverdueItem[] = [];
  for (const b of d.bookings) {
    if (b.status !== "active") continue;
    for (const i of b.installments) {
      if (i.paidAmount < i.amount && i.dueDate < DEMO_TODAY) {
        out.push({ inst: i, bookingId: b.id, plotId: b.plotId, memberId: b.memberId, days: daysBetween(i.dueDate, DEMO_TODAY) });
      }
    }
  }
  return out;
}

export function recoveryAging(d: DemoData) {
  const buckets = [
    { bucket: "0–30 days", min: 0, max: 30, amount: 0, count: 0 },
    { bucket: "31–60 days", min: 31, max: 60, amount: 0, count: 0 },
    { bucket: "61–90 days", min: 61, max: 90, amount: 0, count: 0 },
    { bucket: "90+ days", min: 91, max: Infinity, amount: 0, count: 0 },
  ];
  for (const o of overdueInstallments(d)) {
    const b = buckets.find((x) => o.days >= x.min && o.days <= x.max)!;
    b.amount += o.inst.amount - o.inst.paidAmount;
    b.count++;
  }
  return buckets;
}

/** Top members by overdue amount. */
export function topDefaulters(d: DemoData, n = 10) {
  const by: Record<string, { memberId: string; amount: number; count: number; oldest: number }> = {};
  for (const o of overdueInstallments(d)) {
    const x = (by[o.memberId] ??= { memberId: o.memberId, amount: 0, count: 0, oldest: 0 });
    x.amount += o.inst.amount - o.inst.paidAmount;
    x.count++;
    x.oldest = Math.max(x.oldest, o.days);
  }
  return Object.values(by).sort((a, b) => b.amount - a.amount).slice(0, n);
}

export function openCases(d: DemoData) {
  return d.cases.filter((c) => c.status !== "decided" && c.status !== "closed");
}

export function hearingsWithin(d: DemoData, days: number) {
  const end = addDays(DEMO_TODAY, days);
  return d.cases.filter((c) => c.nextHearing && c.nextHearing >= DEMO_TODAY && c.nextHearing <= end).sort((a, b) => a.nextHearing!.localeCompare(b.nextHearing!));
}

export function openService(d: DemoData) {
  return d.serviceRequests.filter((s) => s.status !== "resolved");
}

/** Account balances from posted vouchers (debit positive). */
export function accountBalances(d: DemoData, from?: string, to?: string) {
  const bal: Record<string, number> = {};
  for (const v of d.vouchers) {
    if (v.status !== "posted") continue;
    if (from && v.date < from) continue;
    if (to && v.date > to) continue;
    for (const l of v.lines) bal[l.accountCode] = (bal[l.accountCode] ?? 0) + l.debit - l.credit;
  }
  return bal;
}

export const userName = (d: DemoData, id: string) => d.users.find((u) => u.id === id)?.name ?? (d.members.find((m) => m.id === id) ? `${d.members.find((m) => m.id === id)!.name} (resident)` : id);
export const memberName = (d: DemoData, id?: string) => (id ? d.members.find((m) => m.id === id)?.name ?? id : "—");
export const plotNo = (d: DemoData, id?: string) => (id ? d.plots.find((p) => p.id === id)?.plotNo ?? id : "—");

// ───────── ledgers ─────────

export interface LedgerRow { date: string; voucherId: string; voucherNo: string; narration: string; account: string; debit: number; credit: number; balance: number }

const LEDGER_ACCOUNTS: Record<string, string> = { "1210": "Plot instalments", "1220": "Maintenance & utilities", "2210": "File deposit" };

/** A member's statement: what they were charged (debit) and paid (credit). 2210 deposits shown as credits. */
export function memberLedger(d: DemoData, memberId: string, plotId?: string): LedgerRow[] {
  const rows: LedgerRow[] = [];
  for (const v of d.vouchers) {
    if (v.status !== "posted") continue;
    for (const l of v.lines) {
      if (l.memberId !== memberId || !LEDGER_ACCOUNTS[l.accountCode]) continue;
      if (plotId && l.plotId !== plotId) continue;
      rows.push({ date: v.date, voucherId: v.id, voucherNo: v.voucherNo, narration: v.narration, account: LEDGER_ACCOUNTS[l.accountCode], debit: l.debit, credit: l.credit, balance: 0 });
    }
  }
  rows.sort((a, b) => a.date.localeCompare(b.date) || a.voucherNo.localeCompare(b.voucherNo));
  let bal = 0;
  for (const r of rows) r.balance = bal += r.debit - r.credit;
  return rows;
}

export function bookingSummary(b: import("./types").Booking) {
  const paid = b.installments.reduce((s, i) => s + i.paidAmount, 0);
  const overdueList = b.installments.filter((i) => i.paidAmount < i.amount && i.dueDate < DEMO_TODAY);
  const overdue = overdueList.reduce((s, i) => s + i.amount - i.paidAmount, 0);
  const next = b.installments.find((i) => i.paidAmount < i.amount && i.dueDate >= DEMO_TODAY);
  const surcharge = b.installments.reduce((s, i) => s + i.surcharge, 0);
  return { paid, outstanding: b.netPrice - paid, overdue, overdueCount: overdueList.length, next, surcharge, pctPaid: Math.round((paid / b.netPrice) * 100) };
}

export function memberPlots(d: DemoData, memberId: string) {
  return d.plots.filter((p) => p.memberId === memberId);
}

export function docsFor(d: DemoData, kind: string, id: string) {
  return d.documents.filter((doc) => doc.links.some((l) => l.kind === kind && l.id === id));
}
