"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { ArrowLeftRight, FileText, HandCoins, KeyRound, Plus, Printer, Stamp, Unlock, UserPlus } from "lucide-react";
import { useData, useStore } from "@/lib/store";
import { fmtDate, pkr } from "@/lib/format";
import { DEMO_TODAY } from "@/lib/config";
import { bookingSummary, docsFor, memberName } from "@/lib/selectors";
import { issueAllotment, releasePlot, requestPossession, requestTransfer, reservePlot } from "@/lib/actions";
import { PageHeader, Panel, PlotStatusBadge, StatusBadge, Empty } from "@/components/common";
import { Field, KeyValues, MiniStat, PrintDialog, Timeline } from "@/components/kit";
import { MemberPicker, ReceivePaymentDialog, instStatus, ConfirmDialog } from "@/components/shared";
import { AllotmentLetterDoc, BookingFormDoc } from "@/components/print-docs";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

const FEATURE = { corner: "Corner (+10%)", park_facing: "Park facing (+10%)", main_boulevard: "Main boulevard (+15%)" } as const;
const INST_TONE = { paid: "good", overdue: "critical", part: "warning", due: "warning", upcoming: "neutral" } as const;
const INST_LABEL = { paid: "Paid", overdue: "Overdue", part: "Part paid", due: "Due", upcoming: "Upcoming" } as const;

export default function PlotDetailPage() {
  const { id } = useParams<{ id: string }>();
  const data = useData();
  const update = useStore((s) => s.update);
  const userId = useStore((s) => s.userId);
  const plot = data.plots.find((p) => p.id === id);
  const [pay, setPay] = useState(false);
  const [print, setPrint] = useState<"booking" | "allotment" | null>(null);
  const [transfer, setTransfer] = useState(false);
  const [reserve, setReserve] = useState(false);
  const [release, setRelease] = useState(false);
  const [to, setTo] = useState<string>();
  const [showAll, setShowAll] = useState(false);

  if (!plot) return <Empty title="Plot not found" />;
  const b = data.bookings.find((x) => x.id === plot.bookingId);
  const sum = b ? bookingSummary(b) : null;
  const plan = b ? data.paymentPlans.find((p) => p.id === b.planId) : null;
  const block = data.blocks.find((x) => x.id === plot.block)!;
  const docs = docsFor(data, "plot", plot.id);
  const pendingTransfer = data.transfers.find((t) => t.plotId === plot.id && t.status === "pending_approval");
  const pendingPossession = data.approvals.find((a) => a.type === "possession" && a.ref.id === plot.id && a.status === "pending");
  const downPaid = b ? b.installments[0].paidAmount >= b.installments[0].amount : false;
  const insts = b ? (showAll ? b.installments : b.installments.filter((i, k) => k < 6 || instStatus(i) !== "paid").slice(0, 14)) : [];

  const act = (fn: Parameters<typeof update>[0], summary: string, toastMsg: string) => {
    update(fn, { action: "Updated", entity: "plot", entityId: plot.id, summary });
    toast.success(toastMsg);
  };

  return (
    <>
      <PageHeader
        title={`Plot ${plot.plotNo}`}
        description={<>{plot.size} {plot.type} · {plot.street}, Block {plot.block} · <PlotStatusBadge status={plot.status} /></>}
        actions={
          <>
            {plot.status === "available" && (
              <>
                <Button variant="outline" onClick={() => setReserve(true)}><Stamp /> Reserve</Button>
                <Button render={<Link href={`/plots/book?plot=${plot.id}`} />} nativeButton={false}><Plus /> Book plot</Button>
              </>
            )}
            {plot.status === "reserved" && (
              <>
                <Button variant="outline" onClick={() => setRelease(true)}><Unlock /> Release</Button>
                <Button render={<Link href={`/plots/book?plot=${plot.id}&member=${plot.memberId}`} />} nativeButton={false}><Plus /> Convert to booking</Button>
              </>
            )}
            {b && (
              <>
                <Button variant="outline" onClick={() => setPrint("booking")}><Printer /> Booking form</Button>
                {b.allotmentLetterNo ? (
                  <Button variant="outline" onClick={() => setPrint("allotment")}><Printer /> Allotment letter</Button>
                ) : (
                  <Button variant="outline" disabled={!downPaid} onClick={() => { act((d) => issueAllotment(d, b.id, userId), `Allotment issued for plot ${plot.plotNo}`, "Allotment letter issued"); setPrint("allotment"); }}>
                    <FileText /> Issue allotment
                  </Button>
                )}
                {!pendingTransfer && plot.status !== "booked" && <Button variant="outline" onClick={() => setTransfer(true)}><ArrowLeftRight /> Transfer</Button>}
                {plot.status === "allotted" && block.possessionOpen && !pendingPossession && (
                  <Button variant="outline" disabled={!!sum?.overdue} title={sum?.overdue ? "Clear overdue dues first" : undefined} onClick={() => act((d) => { requestPossession(d, plot.id, userId); }, `Possession requested for plot ${plot.plotNo}`, "Possession request sent for approval")}>
                    <KeyRound /> Request possession
                  </Button>
                )}
                <Button onClick={() => setPay(true)}><HandCoins /> Receive payment</Button>
              </>
            )}
          </>
        }
      />

      {(pendingTransfer || pendingPossession) && (
        <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
          {pendingTransfer && <>Transfer {pendingTransfer.transferNo} to <b>{memberName(data, pendingTransfer.toMemberId)}</b> is waiting for approval. <Link href="/plots/transfers" className="underline">View transfers</Link></>}
          {pendingPossession && <>Possession handover is waiting for approval. <Link href="/plots/possession" className="underline">View possession requests</Link></>}
        </div>
      )}

      {sum && (
        <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <MiniStat label="Net price" value={pkr(b!.netPrice)} sub={plan?.name} />
          <MiniStat label="Paid" value={pkr(sum.paid)} sub={`${sum.pctPaid}% of price${sum.surcharge ? ` · ${pkr(sum.surcharge)} surcharge` : ""}`} />
          <MiniStat label="Overdue" value={pkr(sum.overdue)} tone={sum.overdue ? "critical" : "good"} sub={sum.overdueCount ? `${sum.overdueCount} instalments past due` : "Nothing overdue"} />
          <MiniStat label="Next instalment" value={sum.next ? pkr(sum.next.amount - sum.next.paidAmount) : "—"} sub={sum.next ? `due ${fmtDate(sum.next.dueDate)}` : "Fully scheduled amount paid"} />
        </div>
      )}

      <div className="grid gap-4 xl:grid-cols-3">
        <div className="space-y-4 xl:col-span-2">
          <Panel title="Plot details">
            <KeyValues items={[
              ["Plot no.", plot.plotNo], ["Block", `Block ${plot.block}`], ["Street", plot.street],
              ["Size", plot.size], ["Type", plot.type === "commercial" ? "Commercial" : "Residential"], ["Base price", pkr(plot.basePrice)],
              ["Features", plot.features.map((f) => FEATURE[f]).join(", ") || "Standard"], ["Price", pkr(plot.price)],
              ["Possession", plot.possessionDate ? `Given ${fmtDate(plot.possessionDate)}${plot.occupied ? " · occupied" : " · not yet built"}` : block.possessionOpen ? "Open in this block" : "Not yet open"],
            ]} />
          </Panel>

          {b && (
            <Panel
              title="Instalment schedule"
              description={`${b.bookingNo} · booked ${fmtDate(b.date)} · ${b.installments.length} entries`}
              action={<Button size="sm" variant="ghost" onClick={() => setShowAll((s) => !s)}>{showAll ? "Show fewer" : "Show all"}</Button>}
              bodyClassName="p-0"
            >
              <table className="w-full text-[13px]">
                <thead className="bg-muted/40 text-xs text-muted-foreground">
                  <tr><th className="px-4 py-2 text-left font-medium">Instalment</th><th className="px-3 py-2 text-left font-medium">Due date</th><th className="px-3 py-2 text-right font-medium">Amount</th><th className="px-3 py-2 text-right font-medium">Paid</th><th className="px-3 py-2 text-left font-medium">Paid on</th><th className="px-4 py-2 text-left font-medium">Status</th></tr>
                </thead>
                <tbody className="divide-y">
                  {insts.map((i) => {
                    const st = instStatus(i);
                    return (
                      <tr key={i.id}>
                        <td className="px-4 py-2">{i.label}</td>
                        <td className="px-3 py-2">{fmtDate(i.dueDate)}</td>
                        <td className="tnum px-3 py-2 text-right">{pkr(i.amount)}</td>
                        <td className="tnum px-3 py-2 text-right">{i.paidAmount ? pkr(i.paidAmount) : "—"}{i.surcharge ? <div className="text-[11px] text-amber-700 dark:text-amber-300">+{pkr(i.surcharge)} surcharge</div> : null}</td>
                        <td className="px-3 py-2">
                          {i.paidDate ? fmtDate(i.paidDate) : "—"}
                          {i.receiptVoucherIds.length > 0 && <Link href={`/accounts/vouchers/${i.receiptVoucherIds[0]}`} className="ml-1.5 text-xs text-primary hover:underline">receipt</Link>}
                        </td>
                        <td className="px-4 py-2"><StatusBadge tone={INST_TONE[st]}>{INST_LABEL[st]}{st === "overdue" ? ` ${Math.floor((Date.parse(DEMO_TODAY) - Date.parse(i.dueDate)) / 864e5)}d` : ""}</StatusBadge></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </Panel>
          )}
        </div>

        <div className="space-y-4">
          <Panel title={plot.status === "reserved" ? "Reserved for" : "Owner"}>
            {plot.memberId ? (() => {
              const m = data.members.find((x) => x.id === plot.memberId)!;
              return (
                <div className="space-y-2 text-sm">
                  <Link href={`/members/${m.id}`} className="text-base font-semibold text-primary hover:underline">{m.name}</Link>
                  <div className="text-xs text-muted-foreground">{m.guardianType} {m.guardianName}</div>
                  <KeyValues cols={2} items={[["Membership", m.membershipNo], ["CNIC", m.cnic], ["Mobile", m.phone], ["City", m.city]]} />
                </div>
              );
            })() : <Empty icon={UserPlus} title="No owner yet" hint="Book or reserve this plot for a member." />}
          </Panel>
          <Panel title="History">
            {plot.history.length ? <Timeline items={plot.history.slice().reverse().map((h) => ({ at: h.at, title: h.event, body: h.memberId ? memberName(data, h.memberId) : undefined }))} /> : <div className="text-sm text-muted-foreground">No activity yet.</div>}
          </Panel>
          <Panel title="Documents" bodyClassName="p-0">
            {docs.length ? (
              <ul className="divide-y">
                {docs.map((doc) => (
                  <li key={doc.id} className="flex items-center gap-3 px-5 py-2.5 text-[13px]">
                    <FileText className="size-4 text-muted-foreground" />
                    <span className="min-w-0 flex-1 truncate">{doc.title}</span>
                    <span className="text-xs text-muted-foreground">{fmtDate(doc.versions.at(-1)!.uploadedAt)}</span>
                  </li>
                ))}
              </ul>
            ) : <div className="px-5 py-4 text-sm text-muted-foreground">No documents yet.</div>}
          </Panel>
        </div>
      </div>

      <ReceivePaymentDialog bookingId={b?.id} open={pay} onOpenChange={setPay} />
      {b && (
        <PrintDialog open={!!print} onOpenChange={(o) => !o && setPrint(null)} title={print === "booking" ? "Booking form" : "Allotment letter"}>
          {print === "booking" ? <BookingFormDoc d={data} b={b} /> : b.allotmentLetterNo ? <AllotmentLetterDoc d={data} b={b} /> : null}
        </PrintDialog>
      )}

      <Dialog open={transfer || reserve} onOpenChange={(o) => { if (!o) { setTransfer(false); setReserve(false); setTo(undefined); } }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{transfer ? `Transfer plot ${plot.plotNo}` : `Reserve plot ${plot.plotNo}`}</DialogTitle>
            <DialogDescription>
              {transfer ? "The transfer needs NOCs from accounts and legal, the transfer fee, and approval (Maker → Checker → Approver)." : "Holds the plot for 7 days against a token payment."}
            </DialogDescription>
          </DialogHeader>
          {transfer && sum && sum.overdue > 0 && (
            <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">Accounts NOC will be withheld: {pkr(sum.overdue)} is overdue on this plot.</p>
          )}
          <Field label={transfer ? "Transfer to member" : "Reserve for member"}>
            <MemberPicker value={to} onChange={setTo} exclude={plot.memberId ? [plot.memberId] : []} />
          </Field>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setTransfer(false); setReserve(false); }}>Cancel</Button>
            <Button
              disabled={!to}
              onClick={() => {
                if (!to) return;
                if (transfer) act((d) => { requestTransfer(d, plot.id, to, userId); }, `Transfer requested for plot ${plot.plotNo} to ${memberName(data, to)}`, "Transfer submitted for approval");
                else act((d) => reservePlot(d, plot.id, to), `Plot ${plot.plotNo} reserved for ${memberName(data, to)}`, "Plot reserved for 7 days");
                setTransfer(false); setReserve(false); setTo(undefined);
              }}
            >
              {transfer ? "Submit transfer" : "Reserve plot"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <ConfirmDialog open={release} onOpenChange={setRelease} title={`Release plot ${plot.plotNo}?`} body="The reservation ends and the plot becomes available for sale again." confirmLabel="Release" destructive
        onConfirm={() => act((d) => releasePlot(d, plot.id), `Reservation on plot ${plot.plotNo} released`, "Plot is available again")} />
    </>
  );
}
