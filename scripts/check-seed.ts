// Sanity checks for the seed: run with `npx tsx scripts/check-seed.ts`
import { createHash } from "node:crypto";
import { generateSeed } from "../src/lib/seed/seed";
import { DEMO_TODAY } from "../src/lib/config";

const d = generateSeed();
const json = JSON.stringify(d);
const again = JSON.stringify(generateSeed());
const hash = (s: string) => createHash("sha1").update(s).digest("hex").slice(0, 12);
let fail = 0;
const check = (ok: boolean, msg: string) => { console.log(`${ok ? "PASS" : "FAIL"}  ${msg}`); if (!ok) fail++; };

console.log("── counts");
const count = (k: keyof typeof d) => (Array.isArray(d[k]) ? (d[k] as unknown[]).length : "-");
for (const k of ["land", "plots", "members", "bookings", "transfers", "vouchers", "bills", "serviceRequests", "cases", "notices", "documents", "approvals", "audit", "bankStatement"] as const)
  console.log(`  ${k.padEnd(16)} ${count(k)}`);
console.log(`  JSON size        ${(json.length / 1024 / 1024).toFixed(2)} MB`);

console.log("── checks");
check(hash(json) === hash(again), `deterministic (hash ${hash(json)})`);

const posted = d.vouchers.filter((v) => v.status === "posted");
const unbalanced = d.vouchers.filter((v) => Math.abs(v.lines.reduce((s, l) => s + l.debit - l.credit, 0)) > 0.001);
check(unbalanced.length === 0, `every voucher balances (${unbalanced.length} unbalanced)`);

const bal: Record<string, number> = {};
for (const v of posted) for (const l of v.lines) bal[l.accountCode] = (bal[l.accountCode] ?? 0) + l.debit - l.credit;
const tb = Object.values(bal).reduce((s, x) => s + x, 0);
check(Math.abs(tb) < 0.001, `trial balance nets to zero (${tb})`);
const leafCodes = new Set(d.accounts.filter((a) => !a.isGroup).map((a) => a.code));
check(Object.keys(bal).every((c) => leafCodes.has(c)), "vouchers only post to leaf accounts");

// running cash balances never negative
for (const code of ["1110", "1120", "1130", "1140"]) {
  let run = 0, minBal = Infinity, minDate = "";
  for (const v of posted.slice().sort((a, b) => a.date.localeCompare(b.date)))
    for (const l of v.lines) if (l.accountCode === code) { run += l.debit - l.credit; if (run < minBal) { minBal = run; minDate = v.date; } }
  check(minBal >= 0, `${code} never negative (min ${Math.round(minBal).toLocaleString("en-PK")} on ${minDate}; closing ${Math.round(run).toLocaleString("en-PK")})`);
}

// member receivable (1210) per booking == net price − paid instalments
const recvByPlot: Record<string, number> = {};
for (const v of posted) for (const l of v.lines) if (l.accountCode === "1210" && l.plotId) recvByPlot[l.plotId] = (recvByPlot[l.plotId] ?? 0) + l.debit - l.credit;
const mism = d.bookings.filter((b) => {
  const paid = b.installments.reduce((s, i) => s + i.paidAmount, 0);
  return Math.abs((recvByPlot[b.plotId] ?? 0) - (b.netPrice - paid)) > 0.001;
});
check(mism.length === 0, `plot receivable matches instalment schedule (${mism.length} mismatches)`);
check(d.bookings.every((b) => b.installments.reduce((s, i) => s + i.amount, 0) === b.netPrice), "instalments add up to net price");

// receivable by member: lines carry the current owner after transfers
const recvByMember: Record<string, number> = {};
for (const v of posted) for (const l of v.lines) if (l.accountCode === "1210" && l.memberId) recvByMember[l.memberId] = (recvByMember[l.memberId] ?? 0) + l.debit - l.credit;
const expectByMember: Record<string, number> = {};
for (const b of d.bookings) expectByMember[b.memberId] = (expectByMember[b.memberId] ?? 0) + b.netPrice - b.installments.reduce((s, i) => s + i.paidAmount, 0);
const mm = Object.keys({ ...recvByMember, ...expectByMember }).filter((m) => Math.abs((recvByMember[m] ?? 0) - (expectByMember[m] ?? 0)) > 0.001);
check(mm.length === 0, `member receivable matches their bookings (${mm.length} mismatches)`);

// utility receivable == unpaid bills
const unpaidBills = d.bills.filter((b) => b.status !== "paid").reduce((s, b) => s + b.total - b.paidAmount, 0);
check(Math.abs((bal["1220"] ?? 0) - unpaidBills) < 0.001, `1220 receivable (${bal["1220"]}) == unpaid bills (${unpaidBills})`);

// landowners payable == unpaid land instalments for parcels with agreements
const landDue = d.land.reduce((s, l) => s + l.payments.filter((p) => !p.paidDate).reduce((a, p) => a + p.amount, 0), 0);
check(Math.abs((bal["2110"] ?? 0) + landDue) < 0.001, `2110 payable (${-(bal["2110"] ?? 0)}) == unpaid land instalments (${landDue})`);

// statuses
const ps: Record<string, number> = {};
d.plots.forEach((p) => (ps[p.status] = (ps[p.status] ?? 0) + 1));
console.log("  plot status", ps);
const ls: Record<string, number> = {};
d.land.forEach((p) => (ls[p.status] = (ls[p.status] ?? 0) + 1));
console.log("  land status", ls);
check(d.plots.filter((p) => ["booked", "allotted", "possession"].includes(p.status)).every((p) => p.bookingId && p.memberId), "sold plots have booking + member");
check(d.plots.filter((p) => p.block === "E" && p.size === "5 Marla" && p.status === "available").length >= d.ballots[1].memberIds.length, "enough Block E plots for the ballot");
check(d.vouchers.every((v) => v.date <= DEMO_TODAY), "no future-dated vouchers");
check(new Set(d.vouchers.map((v) => v.voucherNo)).size === d.vouchers.length, "voucher numbers unique");
const ids = new Set(d.members.map((m) => m.id));
check(d.serviceRequests.every((s) => ids.has(s.memberId)) && d.bills.every((b) => ids.has(b.memberId)), "links point at real members");

// P&L snapshot
const acct = Object.fromEntries(d.accounts.map((a) => [a.code, a]));
const income = Object.entries(bal).filter(([c]) => acct[c].type === "income").reduce((s, [, x]) => s - x, 0);
const expense = Object.entries(bal).filter(([c]) => acct[c].type === "expense").reduce((s, [, x]) => s + x, 0);
console.log(`  income ${Math.round(income).toLocaleString("en-PK")}  expense ${Math.round(expense).toLocaleString("en-PK")}`);
const overdue = d.bookings.flatMap((b) => b.installments).filter((i) => !i.paidDate && i.dueDate < DEMO_TODAY);
console.log(`  overdue instalments ${overdue.length}, amount ${overdue.reduce((s, i) => s + i.amount, 0).toLocaleString("en-PK")}`);
const nov = posted.filter((v) => v.type === "RV" && v.date.startsWith("2026-11")).reduce((s, v) => s + v.lines.reduce((a, l) => a + (["1110", "1120", "1140"].includes(l.accountCode) ? l.debit : 0), 0), 0);
console.log(`  collections Nov 2026 ${nov.toLocaleString("en-PK")}`);

process.exit(fail ? 1 : 0);
