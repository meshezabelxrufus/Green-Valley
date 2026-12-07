// Write operations. Each runs inside store.update(), so it mutates a draft and is saved.
// Accounting follows the same rules as the seed (see the header of seed/seed.ts).

import { DEMO_TODAY, SOCIETY } from "./config";
import { nowISO } from "./store";
import type { ApprovalRequest, DemoData, RoleId, Transfer, Voucher, VoucherLine } from "./types";
import { can } from "./nav";
import { addDays, addMonths, daysBetween, monthKey, totalKanal } from "./format";
import { VOUCHER_APPROVAL_THRESHOLD } from "./config";
import type {
  ApprovalType, Bill, BillLine, Booking, DocumentRecord, EntityRef, Installment, LandParcel, LandStatus, LegalCase,
  LegalNotice, Member, Notification, PaymentPlan, ServiceRequest, ServiceStatus,
} from "./types";

const pad = (n: number, w = 5) => String(n).padStart(w, "0");

export function nextNumber(d: DemoData, key: string): number {
  const n = d.counters[key] ?? 1;
  d.counters[key] = n + 1;
  return n;
}

export function addVoucher(d: DemoData, v: Omit<Voucher, "id" | "voucherNo" | "createdAt">): Voucher {
  const key = `${v.type}-${v.date.slice(0, 4)}`;
  const full: Voucher = {
    ...v,
    id: `v${d.vouchers.length + 1}-${Date.now().toString(36)}`,
    voucherNo: `${key}-${pad(nextNumber(d, key))}`,
    createdAt: nowISO(),
    bankAccountId: v.bankAccountId ?? d.bankAccounts.find((b) => v.lines.some((l) => l.accountCode === b.glCode))?.id,
  };
  d.vouchers.push(full);
  return full;
}

export const dr = (accountCode: string, amount: number, extra: Partial<VoucherLine> = {}): VoucherLine => ({ accountCode, debit: amount, credit: 0, ...extra });
export const cr = (accountCode: string, amount: number, extra: Partial<VoucherLine> = {}): VoucherLine => ({ accountCode, debit: 0, credit: amount, ...extra });

const MODULE_OF: Record<ApprovalRequest["type"], Parameters<typeof can>[2]> = {
  voucher: "accounts", land_payment: "accounts", transfer: "plots", possession: "plots", booking_discount: "plots", noc: "legal",
};

/** The step waiting for a decision, or undefined when finished. */
export function currentStep(a: ApprovalRequest) {
  return a.status === "pending" ? a.steps.find((s) => !s.userId) : undefined;
}

/** Final level needs a Super Admin; Checker needs approve rights on the module. */
export function canDecide(d: DemoData, roleId: RoleId, a: ApprovalRequest): boolean {
  const step = currentStep(a);
  if (!step) return false;
  if (roleId === "super_admin") return true;
  if (step.level === a.levels) return false;
  return can(d, roleId, MODULE_OF[a.type], "approve");
}

export function decideApproval(d: DemoData, approvalId: string, userId: string, decision: "approved" | "rejected", comment: string) {
  const a = d.approvals.find((x) => x.id === approvalId);
  if (!a) return;
  const step = currentStep(a);
  if (!step) return;
  step.userId = userId;
  step.at = nowISO();
  step.decision = decision;
  step.comment = comment || (decision === "approved" ? "Approved." : "Rejected.");

  if (decision === "rejected") {
    a.status = "rejected";
    if (a.ref.kind === "voucher") {
      const v = d.vouchers.find((x) => x.id === a.ref.id);
      if (v) v.status = "rejected";
    }
    if (a.type === "land_payment") {
      const v = d.vouchers.find((x) => x.approvalId === a.id);
      if (v) v.status = "rejected";
    }
    if (a.type === "transfer") {
      const t = d.transfers.find((x) => x.id === a.ref.id);
      if (t) t.status = "rejected";
    }
    return;
  }
  if (step.level < a.levels) return; // more levels to go

  a.status = "approved";
  if (a.type === "voucher") {
    const v = d.vouchers.find((x) => x.id === a.ref.id);
    if (v) v.status = "posted";
  } else if (a.type === "land_payment") {
    const v = d.vouchers.find((x) => x.approvalId === a.id);
    if (v) {
      v.status = "posted";
      const parcel = d.land.find((l) => l.id === a.ref.id);
      const inst = parcel?.payments.find((p) => !p.paidDate && p.amount === voucherDebit(v));
      if (parcel && inst) {
        inst.paidDate = DEMO_TODAY;
        inst.voucherId = v.id;
        if (parcel.status === "legally_verified") parcel.status = "payment_in_progress";
      }
    }
  } else if (a.type === "transfer") {
    completeTransfer(d, a.ref.id, userId);
  } else if (a.type === "possession") {
    const plot = d.plots.find((p) => p.id === a.ref.id);
    if (plot) {
      plot.status = "possession";
      plot.possessionDate = DEMO_TODAY;
      plot.history.push({ at: DEMO_TODAY, event: "Possession handed over", memberId: plot.memberId });
      const m = d.members.find((x) => x.id === plot.memberId);
      m?.history.push({ at: DEMO_TODAY, event: "Possession", detail: `Possession of plot ${plot.plotNo} handed over`, ref: { kind: "plot", id: plot.id } });
    }
  }
}

const voucherDebit = (v: Voucher) => v.lines.reduce((s, l) => s + l.debit, 0);

export function completeTransfer(d: DemoData, transferId: string, userId: string) {
  const t = d.transfers.find((x) => x.id === transferId);
  if (!t || t.status === "completed") return;
  const b = d.bookings.find((x) => x.id === t.bookingId)!;
  const plot = d.plots.find((p) => p.id === t.plotId)!;
  const from = d.members.find((m) => m.id === t.fromMemberId)!;
  const to = d.members.find((m) => m.id === t.toMemberId)!;
  const paid = b.installments.reduce((s, i) => s + i.paidAmount, 0);
  const outstanding = b.netPrice - paid;

  const fee = addVoucher(d, {
    type: "RV", date: DEMO_TODAY, status: "posted", paymentMode: "pay_order",
    narration: `Transfer fee — plot ${plot.plotNo} from ${from.name} to ${to.name}`,
    lines: [dr("1120", t.fee), cr("4120", t.fee, { memberId: to.id, plotId: plot.id })],
    source: { kind: "transfer", id: t.id }, createdBy: userId,
  });
  if (outstanding > 0) {
    addVoucher(d, {
      type: "JV", date: DEMO_TODAY, status: "posted",
      narration: `Receivable transferred with plot ${plot.plotNo} (${b.bookingNo})`,
      lines: [dr("1210", outstanding, { memberId: to.id, plotId: plot.id }), cr("1210", outstanding, { memberId: from.id, plotId: plot.id })],
      source: { kind: "transfer", id: t.id }, createdBy: userId,
    });
  }
  t.feeVoucherId = fee.id;
  t.nocAccounts = true;
  t.nocLegal = true;
  t.status = "completed";
  t.completedAt = DEMO_TODAY;
  b.memberId = to.id;
  plot.memberId = to.id;
  plot.history.push({ at: DEMO_TODAY, event: `Transferred to ${to.name} (${t.transferNo})`, memberId: to.id, ref: { kind: "transfer", id: t.id } });
  from.history.push({ at: DEMO_TODAY, event: "Transfer out", detail: `Plot ${plot.plotNo} transferred to ${to.name}`, ref: { kind: "transfer", id: t.id } });
  to.history.push({ at: DEMO_TODAY, event: "Transfer in", detail: `Plot ${plot.plotNo} received from ${from.name}`, ref: { kind: "transfer", id: t.id } });
  const docN = nextNumber(d, "document");
  d.documents.push({
    id: `d-${Date.now().toString(36)}`, docNo: `DOC-${pad(docN)}`, title: `Transfer NOC ${t.transferNo} — plot ${plot.plotNo}`, type: "noc",
    links: [{ kind: "plot", id: plot.id }, { kind: "member", id: from.id }, { kind: "member", id: to.id }, { kind: "transfer", id: t.id }],
    tags: ["Transfer", "NOC"], versions: [{ version: 1, fileName: `Transfer_NOC_${t.transferNo}.pdf`, sizeKb: 184, uploadedBy: userId, uploadedAt: nowISO() }],
  });
}

export const docPrefix = SOCIETY.code;

// ═══════════════════════════ shared helpers ═══════════════════════════



const uid = (p: string) => `${p}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const r500 = (n: number) => Math.round(n / 500) * 500;
const r1000 = (n: number) => Math.round(n / 1000) * 1000;

export function notify(d: DemoData, n: Omit<Notification, "id" | "at" | "read">) {
  d.notifications.unshift({ ...n, id: uid("nt"), at: nowISO(), read: false });
}

export function requestApproval(d: DemoData, type: ApprovalType, ref: EntityRef, title: string, userId: string, amount?: number): ApprovalRequest {
  const rule = d.approvalRules.find((r) => r.type === type);
  const levels = rule?.levels ?? 2;
  const labels = ["Maker", "Checker", "Approver"] as const;
  const a: ApprovalRequest = {
    id: uid("ap"), type, ref, title, amount, requestedBy: userId, requestedAt: nowISO(), levels, status: "pending",
    steps: Array.from({ length: levels }, (_, i) => (i === 0
      ? { level: 1, label: labels[0], userId, at: nowISO(), decision: "submitted" as const, comment: "Submitted for approval." }
      : { level: i + 1, label: labels[i === levels - 1 ? 2 : i] })),
  };
  if (levels === 1) a.status = "approved";
  d.approvals.unshift(a);
  notify(d, { title: "Approval needed", body: title, roles: ["super_admin", "accountant"], ref });
  return a;
}

export function addDocument(d: DemoData, doc: Omit<DocumentRecord, "id" | "docNo">, url?: string): DocumentRecord {
  const full: DocumentRecord = { ...doc, id: uid("d"), docNo: `DOC-${pad(nextNumber(d, "document"))}` };
  if (url) full.versions[0].url = url;
  d.documents.push(full);
  return full;
}

// ═══════════════════════════ plots & bookings ═══════════════════════════

export function buildInstallments(bookingId: string, plan: PaymentPlan, date: string, netPrice: number): Installment[] {
  const inst: Installment[] = [];
  const down = r1000((netPrice * plan.downPct) / 100);
  inst.push({ id: `${bookingId}-i0`, bookingId, no: 0, label: plan.count === 0 ? "Full payment" : "Down payment", dueDate: date, amount: down, paidAmount: 0, surcharge: 0, receiptVoucherIds: [] });
  if (plan.count > 0) {
    const ms = plan.milestones.map((m) => r1000((netPrice * m.pct) / 100));
    const rest = netPrice - down - ms.reduce((s, a) => s + a, 0);
    const each = r500(rest / plan.count);
    for (let n = 1; n <= plan.count; n++) {
      inst.push({ id: `${bookingId}-i${n}`, bookingId, no: n, label: `Instalment ${n}`, dueDate: addMonths(date, n * plan.everyMonths), amount: n === plan.count ? rest - each * (plan.count - 1) : each, paidAmount: 0, surcharge: 0, receiptVoucherIds: [] });
    }
    plan.milestones.forEach((m, k) => inst.push({ id: `${bookingId}-m${k}`, bookingId, no: plan.count + 1 + k, label: m.label, dueDate: addMonths(date, m.afterMonths), amount: ms[k], paidAmount: 0, surcharge: 0, receiptVoucherIds: [] }));
  }
  return inst;
}

export interface PaymentInput { mode: "cash" | "cheque" | "bank_transfer" | "pay_order"; instrumentNo?: string; bankGl: string }

/** Allocates a receipt to the oldest unpaid instalments; 2% surcharge on instalments paid 30+ days late. */
export function previewAllocation(b: Booking, amount: number, date = DEMO_TODAY) {
  let left = amount;
  const out: { inst: Installment; principal: number; surcharge: number }[] = [];
  for (const i of b.installments) {
    if (left <= 0) break;
    const due = i.amount - i.paidAmount;
    if (due <= 0) continue;
    const surcharge = daysBetween(i.dueDate, date) > 30 && i.surcharge === 0 ? Math.round((i.amount * 0.02) / 100) * 100 : 0;
    if (left >= due + surcharge) {
      out.push({ inst: i, principal: due, surcharge });
      left -= due + surcharge;
    } else {
      out.push({ inst: i, principal: left, surcharge: 0 });
      left = 0;
    }
  }
  return { allocations: out, unallocated: left };
}

export function receiveInstallmentPayment(d: DemoData, bookingId: string, amount: number, pay: PaymentInput, userId: string, date = DEMO_TODAY): Voucher | undefined {
  const b = d.bookings.find((x) => x.id === bookingId);
  if (!b || amount <= 0) return;
  const plot = d.plots.find((p) => p.id === b.plotId)!;
  const member = d.members.find((m) => m.id === b.memberId)!;
  const { allocations } = previewAllocation(b, amount, date);
  if (!allocations.length) return;
  const principal = allocations.reduce((s, a) => s + a.principal, 0);
  const surcharge = allocations.reduce((s, a) => s + a.surcharge, 0);
  const lines = [dr(pay.bankGl, principal + surcharge), cr("1210", principal, { memberId: member.id, plotId: plot.id })];
  if (surcharge) lines.push(cr("4150", surcharge, { memberId: member.id, plotId: plot.id, memo: "Late payment surcharge" }));
  const labels = allocations.map((a) => a.inst.label).join(", ");
  const v = addVoucher(d, {
    type: "RV", date, status: "posted", paymentMode: pay.mode, instrumentNo: pay.instrumentNo,
    narration: `${labels} received — plot ${plot.plotNo}, ${b.bookingNo} — ${member.name}`,
    lines, source: { kind: "booking", id: b.id }, createdBy: userId,
  });
  for (const a of allocations) {
    a.inst.paidAmount += a.principal;
    a.inst.surcharge += a.surcharge;
    if (a.inst.paidAmount >= a.inst.amount) a.inst.paidDate = date;
    a.inst.receiptVoucherIds.push(v.id);
  }
  return v;
}

export function createBooking(
  d: DemoData,
  input: { plotId: string; memberId: string; planId: string; date?: string; downPayment?: PaymentInput | null },
  userId: string,
): Booking {
  const date = input.date ?? DEMO_TODAY;
  const plot = d.plots.find((p) => p.id === input.plotId)!;
  const plan = d.paymentPlans.find((p) => p.id === input.planId)!;
  const member = d.members.find((m) => m.id === input.memberId)!;
  const n = nextNumber(d, "booking");
  const id = uid("bk");
  const discount = r1000((plot.price * plan.discountPct) / 100);
  const netPrice = plot.price - discount;
  const b: Booking = {
    id, bookingNo: `${SOCIETY.code}-BK-${pad(n)}`, plotId: plot.id, memberId: member.id, planId: plan.id, date,
    price: plot.price, discount, netPrice, installments: buildInstallments(id, plan, date, netPrice), status: "active", createdBy: userId,
  };
  d.bookings.push(b);
  addVoucher(d, {
    type: "JV", date, status: "posted", narration: `Booking ${b.bookingNo} — plot ${plot.plotNo} (${plot.size}) sold to ${member.name}`,
    lines: [dr("1210", netPrice, { memberId: member.id, plotId: plot.id }), cr("4110", netPrice, { plotId: plot.id })],
    source: { kind: "booking", id }, createdBy: userId,
  });
  plot.status = "booked";
  plot.memberId = member.id;
  plot.bookingId = id;
  plot.history.push({ at: date, event: "Booked", memberId: member.id, ref: { kind: "booking", id } });
  member.history.push({ at: date, event: "Plot booked", detail: `Booked plot ${plot.plotNo} (${plot.size}) — ${b.bookingNo}`, ref: { kind: "plot", id: plot.id } });
  if (input.downPayment) receiveInstallmentPayment(d, id, b.installments[0].amount, input.downPayment, userId, date);
  addDocument(d, {
    title: `Booking form ${b.bookingNo} — plot ${plot.plotNo}`, type: "agreement", tags: ["Booking"],
    links: [{ kind: "plot", id: plot.id }, { kind: "member", id: member.id }],
    versions: [{ version: 1, fileName: `Booking_form_${b.bookingNo}.pdf`, sizeKb: 212, uploadedBy: userId, uploadedAt: nowISO() }],
  });
  return b;
}

export function issueAllotment(d: DemoData, bookingId: string, userId: string) {
  const b = d.bookings.find((x) => x.id === bookingId)!;
  const plot = d.plots.find((p) => p.id === b.plotId)!;
  if (b.allotmentLetterNo) return;
  b.allotmentLetterNo = `${SOCIETY.code}-AL-${pad(nextNumber(d, "allotment"))}`;
  b.allottedOn = DEMO_TODAY;
  plot.status = "allotted";
  plot.history.push({ at: DEMO_TODAY, event: `Allotment letter issued (${b.allotmentLetterNo})`, memberId: b.memberId });
  d.members.find((m) => m.id === b.memberId)?.history.push({ at: DEMO_TODAY, event: "Allotment", detail: `Allotment letter ${b.allotmentLetterNo} for plot ${plot.plotNo}`, ref: { kind: "plot", id: plot.id } });
  addDocument(d, {
    title: `Allotment letter ${b.allotmentLetterNo} — plot ${plot.plotNo}`, type: "allotment_letter", tags: ["Allotment"],
    links: [{ kind: "plot", id: plot.id }, { kind: "member", id: b.memberId }],
    versions: [{ version: 1, fileName: `Allotment_${b.allotmentLetterNo}.pdf`, sizeKb: 168, uploadedBy: userId, uploadedAt: nowISO() }],
  });
}

export function reservePlot(d: DemoData, plotId: string, memberId: string) {
  const plot = d.plots.find((p) => p.id === plotId)!;
  plot.status = "reserved";
  plot.memberId = memberId;
  plot.history.push({ at: DEMO_TODAY, event: "Reserved (7 days, token received)", memberId });
}

export function releasePlot(d: DemoData, plotId: string) {
  const plot = d.plots.find((p) => p.id === plotId)!;
  plot.status = "available";
  plot.history.push({ at: DEMO_TODAY, event: "Reservation released", memberId: plot.memberId });
  plot.memberId = undefined;
}

export function requestTransfer(d: DemoData, plotId: string, toMemberId: string, userId: string): Transfer {
  const plot = d.plots.find((p) => p.id === plotId)!;
  const b = d.bookings.find((x) => x.id === plot.bookingId)!;
  const FEE: Record<string, number> = { "5 Marla": 50_000, "10 Marla": 75_000, "1 Kanal": 150_000, "2 Kanal": 250_000, "4 Marla Commercial": 200_000, "8 Marla Commercial": 300_000 };
  const overdue = b.installments.some((i) => i.paidAmount < i.amount && i.dueDate < DEMO_TODAY);
  const t: Transfer = {
    id: uid("t"), transferNo: `${SOCIETY.code}-TR-${pad(nextNumber(d, "transfer"), 4)}`, plotId, bookingId: b.id,
    fromMemberId: b.memberId, toMemberId, fee: FEE[plot.size], nocAccounts: !overdue, nocLegal: true,
    status: "pending_approval", requestedAt: DEMO_TODAY,
  };
  const from = d.members.find((m) => m.id === b.memberId)!.name;
  const to = d.members.find((m) => m.id === toMemberId)!.name;
  const a = requestApproval(d, "transfer", { kind: "transfer", id: t.id }, `Transfer of plot ${plot.plotNo}: ${from} → ${to}`, userId, t.fee);
  t.approvalId = a.id;
  d.transfers.push(t);
  return t;
}

export function requestPossession(d: DemoData, plotId: string, userId: string) {
  const plot = d.plots.find((p) => p.id === plotId)!;
  const name = d.members.find((m) => m.id === plot.memberId)?.name ?? "";
  return requestApproval(d, "possession", { kind: "plot", id: plotId }, `Possession of plot ${plot.plotNo} — ${name}`, userId);
}

/** Random draw: assign an available plot of the batch's block & size to each file holder. */
export function runBallot(d: DemoData, ballotId: string, userId: string, seed = Date.now()) {
  const bt = d.ballots.find((x) => x.id === ballotId)!;
  let s = seed % 2147483647;
  const rnd = () => ((s = (s * 48271) % 2147483647) / 2147483647);
  const pool = d.plots.filter((p) => p.block === bt.block && p.size === bt.size && p.status === "available");
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  const results: Record<string, string> = {};
  bt.memberIds.forEach((mid, k) => {
    const plot = pool[k];
    if (!plot) return;
    results[mid] = plot.id;
    const b = createBooking(d, { plotId: plot.id, memberId: mid, planId: "pp2" }, userId);
    // apply the Rs 1,00,000 file deposit to the down payment
    const dep = 100_000;
    addVoucher(d, {
      type: "JV", date: DEMO_TODAY, status: "posted", narration: `Ballot file deposit applied to ${b.bookingNo} — plot ${plot.plotNo}`,
      lines: [dr("2210", dep, { memberId: mid }), cr("1210", dep, { memberId: mid, plotId: plot.id })],
      source: { kind: "booking", id: b.id }, createdBy: userId,
    });
    b.installments[0].paidAmount += dep;
    plot.history.push({ at: DEMO_TODAY, event: `Allocated in ballot (${bt.name})`, memberId: mid });
  });
  bt.results = results;
  bt.status = "completed";
  bt.heldOn = DEMO_TODAY;
  return results;
}

// ═══════════════════════════ members ═══════════════════════════

export function createMember(d: DemoData, m: Omit<Member, "id" | "membershipNo" | "joinedOn" | "status" | "history" | "portalPin" | "kyc"> & { kycDone: string[] }): Member {
  const n = nextNumber(d, "member");
  const items = ["CNIC copy (front & back)", "2 passport-size photographs", "Nominee CNIC copy", "Undertaking on stamp paper"];
  const checklist = items.map((item) => ({ item, done: m.kycDone.includes(item) }));
  const done = checklist.filter((c) => c.done).length;
  const { kycDone: _k, ...rest } = m;
  void _k;
  const member: Member = {
    ...rest, id: uid("m"), membershipNo: `${SOCIETY.code}-${n}`, joinedOn: DEMO_TODAY, status: "active", portalPin: "1234",
    kyc: { status: done === items.length ? "verified" : done === 0 ? "pending" : "partial", checklist },
    history: [{ at: DEMO_TODAY, event: "Membership registered", detail: `Membership ${SOCIETY.code}-${n} created` }],
  };
  d.members.push(member);
  return member;
}

// ═══════════════════════════ accounts ═══════════════════════════

export function createManualVoucher(d: DemoData, v: Omit<Voucher, "id" | "voucherNo" | "createdAt" | "status">, userId: string): Voucher {
  const amount = v.lines.reduce((s, l) => s + l.debit, 0);
  const needs = amount >= VOUCHER_APPROVAL_THRESHOLD;
  const voucher = addVoucher(d, { ...v, status: needs ? "pending_approval" : "posted", createdBy: userId });
  if (needs) {
    const a = requestApproval(d, "voucher", { kind: "voucher", id: voucher.id }, voucher.narration, userId, amount);
    voucher.approvalId = a.id;
  }
  return voucher;
}

// ═══════════════════════════ land ═══════════════════════════

export const LAND_FLOW: LandStatus[] = ["negotiation", "agreement", "fard_verified", "legally_verified", "payment_in_progress", "mutation_done", "acquired"];

export function createLand(d: DemoData, l: Pick<LandParcel, "mauza" | "khasraNo" | "khewatNo" | "khatoniNo" | "areaKanal" | "areaMarla" | "owners" | "pricePerKanal">, userId: string): LandParcel {
  const n = nextNumber(d, "land");
  const center = d.land[0]?.polygon[0] ?? [31.39, 74.26];
  const lat = center[0] - 0.012 - (n % 5) * 0.003, lng = center[1] + 0.02 + (n % 3) * 0.004;
  const side = Math.sqrt(totalKanal(l.areaKanal, l.areaMarla) * 505.86) / 111_000;
  const parcel: LandParcel = {
    ...l, id: uid("l"), code: `LP-${pad(n, 4)}`, tehsil: "Raiwind", district: "Lahore",
    totalPrice: r1000(l.pricePerKanal * totalKanal(l.areaKanal, l.areaMarla)), status: "negotiation",
    survey: { surveyor: "Engr. Ahmad Nawaz", soilType: "Loam", access: "Link road (20 ft)", remarks: "Survey pending." },
    polygon: [[lat, lng], [lat, lng + side * 1.2], [lat - side * 0.85, lng + side * 1.2], [lat - side * 0.85, lng]],
    payments: [], notes: [{ id: uid("ln"), at: nowISO(), userId, text: "Parcel added to acquisition pipeline." }], createdAt: DEMO_TODAY,
  };
  d.land.push(parcel);
  return parcel;
}

/** Moves a parcel to the next stage, filling in that stage's record. */
export function advanceLand(d: DemoData, landId: string, userId: string, extra: { patwari?: string; lawyer?: string } = {}) {
  const l = d.land.find((x) => x.id === landId)!;
  const next = LAND_FLOW[LAND_FLOW.indexOf(l.status) + 1];
  if (!next) return;
  if (next === "agreement") {
    const advance = r1000(l.totalPrice * 0.2);
    l.agreement = { date: DEMO_TODAY, agreementNo: `AGR-${DEMO_TODAY.slice(0, 4)}-${l.code.slice(3)}`, witness1: "Muhammad Aslam", witness2: "Ghulam Rasool", advancePaid: advance };
    const each = r1000((l.totalPrice - advance) / 4);
    l.payments = [{ id: uid("lp"), no: 0, dueDate: DEMO_TODAY, amount: advance }, ...[1, 2, 3, 4].map((n) => ({ id: uid("lp"), no: n, dueDate: addMonths(DEMO_TODAY, n * 2), amount: n === 4 ? l.totalPrice - advance - each * 3 : each }))];
    l.survey.surveyedOn = l.survey.surveyedOn ?? addDays(DEMO_TODAY, -3);
    addVoucher(d, {
      type: "JV", date: DEMO_TODAY, status: "posted", narration: `Land purchase agreement ${l.agreement.agreementNo} — Khasra ${l.khasraNo}, ${l.mauza}`,
      lines: [dr("1310", l.totalPrice, { landId: l.id }), cr("2110", l.totalPrice, { landId: l.id })], source: { kind: "land", id: l.id }, createdBy: userId,
    });
  }
  if (next === "fard_verified") l.fard = { fardNo: `F-${String(Date.now()).slice(-5)}`, issuedOn: DEMO_TODAY, patwari: extra.patwari ?? "Ghulam Rasool", verified: true, remarks: "Ownership matches agreement." };
  if (next === "legally_verified") l.legal = { lawyer: extra.lawyer ?? "Advocate Shazia Rafiq", verifiedOn: DEMO_TODAY, encumbrance: false, remarks: "Title clear. No litigation found." };
  if (next === "mutation_done") l.mutation = { intiqalNo: String(Date.now()).slice(-4), date: DEMO_TODAY };
  l.status = next;
  l.notes.push({ id: uid("ln"), at: nowISO(), userId, text: `Stage moved to ${next.replace(/_/g, " ")}.` });
}

/** Pays one landowner instalment: big ones go to approval first. */
export function payLandInstallment(d: DemoData, landId: string, instId: string, userId: string): "posted" | "pending" {
  const l = d.land.find((x) => x.id === landId)!;
  const p = l.payments.find((x) => x.id === instId)!;
  const needs = p.amount >= VOUCHER_APPROVAL_THRESHOLD;
  const v = addVoucher(d, {
    type: "PV", date: DEMO_TODAY, status: needs ? "pending_approval" : "posted", paymentMode: "pay_order",
    narration: `Payment to landowners — ${p.no === 0 ? "advance" : "instalment " + p.no} — ${l.code}, Khasra ${l.khasraNo}`,
    lines: [dr("2110", p.amount, { landId: l.id }), cr("1120", p.amount)], source: { kind: "land", id: l.id }, createdBy: userId,
  });
  if (needs) {
    const a = requestApproval(d, "land_payment", { kind: "land", id: l.id }, `Land instalment ${p.no} — ${l.code} (${l.mauza})`, userId, p.amount);
    v.approvalId = a.id;
    return "pending";
  }
  p.paidDate = DEMO_TODAY;
  p.voucherId = v.id;
  if (l.status === "legally_verified") l.status = "payment_in_progress";
  return "posted";
}

// ═══════════════════════════ billing ═══════════════════════════

export function billLinesFor(d: DemoData, plotId: string, month: string): BillLine[] {
  const plot = d.plots.find((p) => p.id === plotId)!;
  const rate = (h: string) => d.chargeRates.find((c) => c.head === h)!;
  const lines: BillLine[] = (["maintenance", "security", "garbage"] as const).map((h) => ({ head: h, label: rate(h).label, amount: rate(h).bySize[plot.size] ?? 0 }));
  if (plot.occupied) {
    lines.push({ head: "water", label: rate("water").label, amount: rate("water").bySize[plot.size] ?? 0 });
    let h = 0;
    for (const c of plotId + month) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    const summer = ["05", "06", "07", "08", "09"].includes(month.slice(5));
    const units = Math.round((140 + (h % 380)) * (summer ? 1.9 : 1));
    const per = rate("electricity").perUnit ?? 55;
    lines.push({ head: "electricity", label: `Electricity (${units} units @ Rs ${per})`, amount: Math.round((units * per) / 10) * 10 });
  }
  return lines;
}

export function generateBills(d: DemoData, month: string, userId: string): number {
  if (d.bills.some((b) => b.month === month)) return 0;
  const issueDate = DEMO_TODAY;
  const dueDate = addDays(issueDate, 14);
  const plots = d.plots.filter((p) => p.status === "possession" && p.memberId && p.possessionDate && monthKey(p.possessionDate) < month);
  const bills: Bill[] = plots.map((p) => {
    const lines = billLinesFor(d, p.id, month);
    const arrears = d.bills.filter((b) => b.plotId === p.id && b.status !== "paid").reduce((s, b) => s + b.total - b.paidAmount, 0);
    const n = nextNumber(d, "bill");
    return {
      id: uid("bl"), billNo: `${SOCIETY.code}-BL-${month.slice(2, 4)}${month.slice(5)}-${pad(n % 10000, 4)}`, month, plotId: p.id, memberId: p.memberId!,
      issueDate, dueDate, lines, arrears, penalty: 0, total: lines.reduce((s, l) => s + l.amount, 0), paidAmount: 0, status: "unpaid",
    };
  });
  if (!bills.length) return 0;
  const maint = bills.reduce((s, b) => s + b.lines.filter((l) => l.head !== "water" && l.head !== "electricity").reduce((a, l) => a + l.amount, 0), 0);
  const util = bills.reduce((s, b) => s + b.lines.filter((l) => l.head === "water" || l.head === "electricity").reduce((a, l) => a + l.amount, 0), 0);
  const lines = bills.map((b) => dr("1220", b.total, { memberId: b.memberId, plotId: b.plotId }));
  lines.push(cr("4130", maint));
  if (util) lines.push(cr("4140", util));
  addVoucher(d, { type: "JV", date: issueDate, status: "posted", narration: `Maintenance & utility bills for ${month} (${bills.length} bills)`, lines, createdBy: userId });
  d.bills.push(...bills);
  return bills.length;
}

export function receiveBill(d: DemoData, billId: string, pay: PaymentInput, userId: string): Voucher | undefined {
  const b = d.bills.find((x) => x.id === billId);
  if (!b || b.status === "paid") return;
  const due = b.total - b.paidAmount;
  const penalty = DEMO_TODAY > b.dueDate ? Math.round((b.total * d.penaltyRule.latePct) / 100 / 10) * 10 : 0;
  const plot = d.plots.find((p) => p.id === b.plotId)!;
  const lines = [dr(pay.bankGl, due + penalty), cr("1220", due, { memberId: b.memberId, plotId: b.plotId })];
  if (penalty) lines.push(cr("4150", penalty, { memberId: b.memberId, plotId: b.plotId, memo: "Late payment penalty" }));
  const v = addVoucher(d, { type: "RV", date: DEMO_TODAY, status: "posted", paymentMode: pay.mode, instrumentNo: pay.instrumentNo, narration: `Bill ${b.billNo} paid — plot ${plot.plotNo}`, lines, source: { kind: "bill", id: b.id }, createdBy: userId });
  b.paidAmount = b.total;
  b.penalty = penalty;
  b.paidDate = DEMO_TODAY;
  b.voucherId = v.id;
  b.status = "paid";
  return v;
}

// ═══════════════════════════ service requests ═══════════════════════════

export function createServiceRequest(d: DemoData, s: Pick<ServiceRequest, "memberId" | "plotId" | "category" | "priority" | "subject" | "description" | "source">, by: string): ServiceRequest {
  const n = nextNumber(d, "service");
  const sr: ServiceRequest = { ...s, id: uid("sr"), ticketNo: `SR-${pad(n)}`, status: "new", createdAt: nowISO(), timeline: [{ at: nowISO(), status: "new", note: s.source === "portal" ? "Filed by resident on the portal" : "Complaint registered", by }] };
  d.serviceRequests.push(sr);
  notify(d, { title: `New complaint ${sr.ticketNo}`, body: sr.subject, roles: ["super_admin", "front_desk"], ref: { kind: "service", id: sr.id } });
  return sr;
}

export function moveServiceRequest(d: DemoData, id: string, status: ServiceStatus, by: string, note: string, assigneeId?: string) {
  const s = d.serviceRequests.find((x) => x.id === id)!;
  if (assigneeId) s.assigneeId = assigneeId;
  s.status = status;
  s.timeline.push({ at: nowISO(), status, note, by });
}

// ═══════════════════════════ legal ═══════════════════════════

export function createCase(d: DemoData, c: Omit<LegalCase, "id" | "hearings" | "checklist" | "status">): LegalCase {
  const lc: LegalCase = {
    ...c, id: uid("c"), status: "filed", hearings: [],
    checklist: ["Power of attorney (Wakalatnama) filed", "Copy of plaint / written statement", "Relevant agreement copies attached", "Fard / revenue record attached", "Payment ledger certified by accounts"].map((item) => ({ item, done: false })),
  };
  d.cases.push(lc);
  return lc;
}

export function addHearing(d: DemoData, caseId: string, h: { date: string; proceedings: string; nextDate?: string; status?: LegalCase["status"] }) {
  const c = d.cases.find((x) => x.id === caseId)!;
  c.hearings.push({ date: h.date, proceedings: h.proceedings, nextDate: h.nextDate });
  c.nextHearing = h.nextDate;
  if (h.status) c.status = h.status;
  else if (c.status === "filed") c.status = "hearing";
}

export function createNotice(d: DemoData, n: Omit<LegalNotice, "id" | "noticeNo" | "status" | "sentOn" | "replyBy">, send: boolean): LegalNotice {
  const ln: LegalNotice = { ...n, id: uid("n"), noticeNo: `${SOCIETY.code}-LN-${pad(nextNumber(d, "notice"), 4)}`, status: send ? "sent" : "draft", sentOn: send ? DEMO_TODAY : undefined, replyBy: send ? addDays(DEMO_TODAY, 15) : undefined };
  d.notices.push(ln);
  return ln;
}
