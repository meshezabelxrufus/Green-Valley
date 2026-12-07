"use client";

import { SOCIETY } from "@/lib/config";
import { fmtDate, pkr } from "@/lib/format";
import { memberLedger, bookingSummary } from "@/lib/selectors";
import type { Bill, Booking, DemoData, LegalNotice, Member, Plot, Voucher } from "@/lib/types";
import { Barcode, Letterhead, PrintTable, Signatures } from "@/components/kit";

const Row = ({ k, v }: { k: string; v: React.ReactNode }) => (
  <div className="flex gap-2 border-b border-dotted border-neutral-300 py-1"><span className="w-44 shrink-0 text-neutral-600">{k}</span><span className="font-medium">{v}</span></div>
);

export function BookingFormDoc({ d, b }: { d: DemoData; b: Booking }) {
  const plot = d.plots.find((p) => p.id === b.plotId)!;
  const m = d.members.find((x) => x.id === b.memberId)!;
  const plan = d.paymentPlans.find((p) => p.id === b.planId)!;
  return (
    <>
      <Letterhead title="Booking Form" refNo={b.bookingNo} date={b.date} />
      <h3 className="mb-1 font-semibold">Applicant</h3>
      <Row k="Name" v={`${m.name} ${m.guardianType} ${m.guardianName}`} />
      <Row k="CNIC" v={m.cnic} />
      <Row k="Membership no." v={m.membershipNo} />
      <Row k="Address" v={m.address} />
      <Row k="Mobile" v={m.phone} />
      <Row k="Nominee" v={m.nominees.map((n) => `${n.name} (${n.relation}, ${n.sharePct}%)`).join("; ")} />
      <h3 className="mb-1 mt-5 font-semibold">Plot</h3>
      <Row k="Plot no." v={`${plot.plotNo}, ${plot.street}, Block ${plot.block}`} />
      <Row k="Size / type" v={`${plot.size} · ${plot.type}`} />
      <Row k="Price" v={pkr(b.price)} />
      {b.discount > 0 && <Row k="Discount" v={pkr(b.discount)} />}
      <Row k="Net price" v={pkr(b.netPrice)} />
      <Row k="Payment plan" v={plan.name} />
      <h3 className="mb-2 mt-5 font-semibold">Payment schedule</h3>
      <PrintTable
        head={["#", "Description", "Due date", "Amount"]}
        rows={b.installments.slice(0, 14).map((i) => [String(i.no), i.label, fmtDate(i.dueDate), pkr(i.amount)])}
        foot={b.installments.length > 14 ? ["", `… and ${b.installments.length - 14} more instalments`, "", ""] : undefined}
      />
      <p className="mt-4 text-[11px] leading-relaxed text-neutral-600">
        I agree to abide by the rules and regulations of {SOCIETY.name}. Instalments paid more than 30 days late carry a 2% surcharge. Persistent default may lead to cancellation of the booking.
      </p>
      <Signatures labels={["Applicant", "Sales Officer", "Authorised Signatory"]} />
    </>
  );
}

export function AllotmentLetterDoc({ d, b }: { d: DemoData; b: Booking }) {
  const plot = d.plots.find((p) => p.id === b.plotId)!;
  const m = d.members.find((x) => x.id === b.memberId)!;
  return (
    <>
      <Letterhead title="Provisional Allotment Letter" refNo={b.allotmentLetterNo} date={b.allottedOn} />
      <p>To,<br /><b>{m.name}</b> {m.guardianType} {m.guardianName}<br />CNIC {m.cnic}<br />{m.address}</p>
      <p className="mt-4"><b>Subject: Provisional allotment of plot {plot.plotNo}</b></p>
      <p className="mt-3 leading-relaxed">
        We are pleased to inform you that plot no. <b>{plot.plotNo}</b>, measuring <b>{plot.size}</b>, situated on {plot.street}, Block {plot.block}, {SOCIETY.name}, has been provisionally allotted to you against booking {b.bookingNo} dated {fmtDate(b.date)}.
      </p>
      <p className="mt-3 leading-relaxed">
        This allotment is subject to payment of all remaining instalments as per the schedule. Possession will be handed over after development of the block and clearance of dues. This letter is not transferable except through the society&apos;s transfer procedure.
      </p>
      <div className="mt-5 rounded border border-neutral-300 p-3 text-xs">
        <div className="flex justify-between"><span>Total price</span><b>{pkr(b.netPrice)}</b></div>
        <div className="flex justify-between"><span>Received to date</span><b>{pkr(bookingSummary(b).paid)}</b></div>
        <div className="flex justify-between"><span>Balance</span><b>{pkr(bookingSummary(b).outstanding)}</b></div>
      </div>
      <Signatures labels={["Secretary", "Administrator"]} />
    </>
  );
}

export function StatementDoc({ d, m, plotId }: { d: DemoData; m: Member; plotId?: string }) {
  const rows = memberLedger(d, m.id, plotId);
  const dr = rows.reduce((s, r) => s + r.debit, 0), cr = rows.reduce((s, r) => s + r.credit, 0);
  return (
    <>
      <Letterhead title="Statement of Account" refNo={m.membershipNo} />
      <Row k="Member" v={`${m.name} ${m.guardianType} ${m.guardianName}`} />
      <Row k="CNIC" v={m.cnic} />
      <Row k="Plots" v={d.plots.filter((p) => p.memberId === m.id).map((p) => p.plotNo).join(", ") || "—"} />
      <div className="mt-4">
        <PrintTable
          head={["Date", "Voucher", "Description", "Charged (Rs)", "Paid (Rs)", "Balance (Rs)"]}
          rows={rows.map((r) => [fmtDate(r.date), r.voucherNo, r.narration, r.debit ? pkr(r.debit) : "", r.credit ? pkr(r.credit) : "", pkr(r.balance)])}
          foot={["", "", "Totals", pkr(dr), pkr(cr), pkr(dr - cr)]}
        />
      </div>
      <p className="mt-3 text-[11px] text-neutral-600">Balance is the amount payable by the member (charges less payments). Future instalments are not included until they fall due on the books.</p>
      <Signatures labels={["Prepared by (Accounts)", "Checked by"]} />
    </>
  );
}

export function VoucherDoc({ d, v }: { d: DemoData; v: Voucher }) {
  const acc = Object.fromEntries(d.accounts.map((a) => [a.code, a.name]));
  const total = v.lines.reduce((s, l) => s + l.debit, 0);
  const title = { RV: "Receipt Voucher", PV: "Payment Voucher", JV: "Journal Voucher" }[v.type];
  return (
    <>
      <Letterhead title={title} refNo={v.voucherNo} date={v.date} />
      <Row k="Narration" v={v.narration} />
      {v.paymentMode && <Row k="Mode" v={`${v.paymentMode.replace("_", " ")}${v.instrumentNo ? " · " + v.instrumentNo : ""}`} />}
      <div className="mt-4">
        <PrintTable
          head={["Account", "Description", "Debit (Rs)", "Credit (Rs)"]}
          rows={v.lines.map((l) => [`${l.accountCode} · ${acc[l.accountCode]}`, l.memo ?? (l.memberId ? d.members.find((m) => m.id === l.memberId)?.name ?? "" : ""), l.debit ? pkr(l.debit) : "", l.credit ? pkr(l.credit) : ""])}
          foot={["", "Total", pkr(total), pkr(total)]}
        />
      </div>
      <Signatures labels={["Prepared by", "Checked by", "Approved by"]} />
    </>
  );
}

export function BillDoc({ d, b }: { d: DemoData; b: Bill }) {
  const plot = d.plots.find((p) => p.id === b.plotId)!;
  const m = d.members.find((x) => x.id === b.memberId)!;
  const late = Math.round((b.total * d.penaltyRule.latePct) / 100 / 10) * 10;
  const copy = (label: string) => (
    <div className="rounded border border-neutral-400 p-4">
      <div className="mb-2 flex items-center justify-between text-[11px] uppercase tracking-wider text-neutral-500"><span>{label}</span><span>{b.billNo}</span></div>
      <Row k="Resident" v={m.name} />
      <Row k="Plot" v={`${plot.plotNo} · ${plot.size}`} />
      <Row k="Billing month" v={b.month} />
      <div className="mt-2">
        <PrintTable head={["Charge", "Amount"]} rows={b.lines.map((l) => [l.label, pkr(l.amount)])} foot={["Current charges", pkr(b.total)]} />
      </div>
      <div className="mt-2 grid grid-cols-3 gap-2 text-xs">
        <div>Arrears<br /><b>{pkr(b.arrears)}</b></div>
        <div>Payable by {fmtDate(b.dueDate)}<br /><b>{pkr(b.total + b.arrears)}</b></div>
        <div>After due date<br /><b>{pkr(b.total + b.arrears + late)}</b></div>
      </div>
      <div className="mt-3 flex justify-center"><Barcode value={b.billNo.replace(/-/g, "")} /></div>
    </div>
  );
  return (
    <>
      <Letterhead title="Maintenance & Utility Bill" refNo={b.billNo} date={b.issueDate} />
      <div className="grid gap-4">{copy("Resident copy")}{copy("Bank copy")}</div>
      <p className="mt-3 text-[11px] text-neutral-600">Pay at any HBL / Bank Alfalah branch or the society office. A {d.penaltyRule.latePct}% late payment charge applies after the due date.</p>
    </>
  );
}

export function NoticeDoc({ n }: { n: LegalNotice }) {
  return (
    <>
      <Letterhead title="Legal Notice" refNo={n.noticeNo} date={n.sentOn} />
      <p>To,<br /><b>{n.to}</b></p>
      <p className="mt-4"><b>Subject: {n.subject}</b></p>
      <p className="mt-3 whitespace-pre-line leading-relaxed">{n.body}</p>
      {n.replyBy && <p className="mt-3">You are required to respond by <b>{fmtDate(n.replyBy)}</b>.</p>}
      <Signatures labels={["Legal Officer", "Secretary"]} />
    </>
  );
}

export function NocDoc({ title, refNo, to, plot, body }: { title: string; refNo: string; to: string; plot?: Plot; body: string }) {
  return (
    <>
      <Letterhead title={title} refNo={refNo} />
      <p>To whom it may concern,</p>
      <p className="mt-3 whitespace-pre-line leading-relaxed">{body}</p>
      {plot && <p className="mt-3">Plot: <b>{plot.plotNo}</b>, {plot.street}, Block {plot.block} ({plot.size}) · Holder: <b>{to}</b></p>}
      <p className="mt-3 text-[11px] text-neutral-600">This NOC is valid for 30 days from the date of issue.</p>
      <Signatures labels={["Accounts", "Legal", "Secretary"]} />
    </>
  );
}
