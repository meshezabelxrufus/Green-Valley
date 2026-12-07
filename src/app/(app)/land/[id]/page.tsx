"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Check, ChevronRight, FileText, Printer, Send } from "lucide-react";
import { useData, useStore } from "@/lib/store";
import { fmtArea, fmtDate, fmtDateTime, pkr, totalKanal } from "@/lib/format";
import { LAND_STATUS, LAND_STATUS_ORDER } from "@/lib/status";
import { advanceLand, payLandInstallment } from "@/lib/actions";
import { LAND_NEXT_LABEL, landBlocker, landPaid } from "@/lib/land";
import { docsFor, userName, voucherAmount } from "@/lib/selectors";
import { Empty, PageHeader, Panel, StatusBadge } from "@/components/common";
import { Field, KeyValues, Letterhead, MiniStat, PrintDialog, PrintTable, Signatures, TextInput } from "@/components/kit";
import { ApprovalActions, ConfirmDialog, StepTrail } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { LandMap, LandTabs } from "../tabs";

const th = "px-4 py-2 text-left font-medium";
const td = "px-4 py-2";

export default function LandParcelPage() {
  const { id } = useParams<{ id: string }>();
  const data = useData();
  const update = useStore((s) => s.update);
  const userId = useStore((s) => s.userId);
  const [advance, setAdvance] = useState(false);
  const [extra, setExtra] = useState({ patwari: "Ghulam Rasool", lawyer: "Advocate Shazia Rafiq" });
  const [payId, setPayId] = useState<string>();
  const [note, setNote] = useState("");
  const [print, setPrint] = useState(false);
  const l = data.land.find((x) => x.id === id);
  if (!l) return <Empty title="Parcel not found" />;

  const step = LAND_STATUS_ORDER.indexOf(l.status);
  const paid = landPaid(l);
  const block = landBlocker(l);
  const pendingV = data.vouchers.filter((v) => v.status === "pending_approval" && v.source?.kind === "land" && v.source.id === l.id);
  const approvals = data.approvals.filter((a) => a.type === "land_payment" && a.ref.id === l.id);
  const pendingInst = new Set<string>();
  for (const v of pendingV) { const i = l.payments.find((p) => !p.paidDate && p.amount === voucherAmount(v) && !pendingInst.has(p.id)); if (i) pendingInst.add(i.id); }
  const docs = docsFor(data, "land", l.id);
  const canPay = ["agreement", "fard_verified", "legally_verified", "payment_in_progress"].includes(l.status);
  const payInst = l.payments.find((p) => p.id === payId);

  const doAdvance = () => {
    const label = LAND_NEXT_LABEL[l.status];
    update((d) => advanceLand(d, l.id, userId, extra), { action: "Updated", entity: "land", entityId: l.id, summary: `${l.code} — ${label}` });
    toast.success(`${l.code}: ${label}`);
    setAdvance(false);
  };
  const doPay = () => {
    if (!payInst) return;
    let res = "";
    update((d) => { res = payLandInstallment(d, l.id, payInst.id, userId); }, { action: "Created", entity: "voucher", entityId: l.id, summary: `Land payment ${payInst.no === 0 ? "advance" : "instalment " + payInst.no} — ${l.code}`, newValue: pkr(payInst.amount) });
    toast.success(res === "posted" ? "Payment posted" : "Payment sent for approval", { description: res === "posted" ? "PV posted, landowners payable reduced." : "Checker and Approver must sign off before the pay order is released." });
    setPayId(undefined);
  };
  const addNote = () => {
    if (!note.trim()) return;
    update((d) => { d.land.find((x) => x.id === l.id)!.notes.push({ id: `ln${Date.now()}`, at: new Date().toISOString(), userId, text: note.trim() }); }, { action: "Updated", entity: "land", entityId: l.id, summary: `Note added on ${l.code}` });
    setNote("");
  };

  return (
    <>
      <PageHeader
        title={`${l.code} · Khasra ${l.khasraNo}`}
        description={<>{l.mauza}, Tehsil {l.tehsil}, District {l.district} · <StatusBadge tone={LAND_STATUS[l.status].tone}>{LAND_STATUS[l.status].label}</StatusBadge></>}
        actions={<>
          {l.agreement && <Button variant="outline" onClick={() => setPrint(true)}><Printer /> Agreement</Button>}
          {l.status !== "acquired" && <Button onClick={() => setAdvance(true)} disabled={!!block} title={block ?? undefined}>{block ?? LAND_NEXT_LABEL[l.status]} {!block && <ChevronRight />}</Button>}
        </>}
      />
      <LandTabs />
      <ol className="mb-4 grid grid-cols-7 gap-1">
        {LAND_STATUS_ORDER.map((s, i) => (
          <li key={s} className="text-center">
            <div className={cn("h-1.5 rounded-full", i <= step ? "bg-primary" : "bg-muted")} />
            <div className={cn("mt-1.5 hidden text-[11px] sm:block", i === step ? "font-semibold text-foreground" : i < step ? "text-muted-foreground" : "text-muted-foreground/60")}>{i < step && <Check className="mr-0.5 inline size-3" />}{LAND_STATUS[s].label}</div>
          </li>
        ))}
      </ol>
      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        <MiniStat label="Area" value={fmtArea(l.areaKanal, l.areaMarla)} sub={`${totalKanal(l.areaKanal, l.areaMarla).toFixed(2)} Kanal`} />
        <MiniStat label="Agreed price" value={pkr(l.totalPrice)} sub={`${pkr(l.pricePerKanal)} per Kanal`} />
        <MiniStat label="Paid to owners" value={pkr(paid)} sub={l.agreement ? `${Math.round((paid / l.totalPrice) * 100)}%` : "No agreement yet"} tone={paid && paid === l.totalPrice ? "good" : undefined} />
        <MiniStat label="Still owed" value={pkr(l.agreement ? l.totalPrice - paid : 0)} sub={pendingV.length ? `${pendingV.length} payment awaiting approval` : undefined} />
      </div>

      <Tabs defaultValue="overview">
        <TabsList variant="line" className="mb-4 w-full justify-start overflow-x-auto">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="records">Agreement, Fard & legal</TabsTrigger>
          <TabsTrigger value="payments">Payments ({l.payments.length})</TabsTrigger>
          <TabsTrigger value="notes">Notes ({l.notes.length})</TabsTrigger>
          <TabsTrigger value="docs">Documents ({docs.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="overview">
          <div className="grid gap-4 xl:grid-cols-2">
            <div className="space-y-4">
              <Panel title="Revenue record">
                <KeyValues items={[["Mauza", l.mauza], ["Khasra no.", l.khasraNo], ["Khewat no.", l.khewatNo], ["Khatoni no.", l.khatoniNo], ["Tehsil", l.tehsil], ["District", l.district]]} />
              </Panel>
              <Panel title="Owners" description="Shares as per Fard" bodyClassName="p-0">
                <table className="w-full text-[13px]"><thead className="bg-muted/40 text-xs text-muted-foreground"><tr><th className={th}>Name</th><th className={th}>CNIC</th><th className={th}>Mobile</th><th className={`${th} text-right`}>Share</th><th className={`${th} text-right`}>Amount</th></tr></thead>
                  <tbody className="divide-y">{l.owners.map((o) => <tr key={o.cnic}><td className={td}>{o.name}<div className="text-xs text-muted-foreground">S/O {o.fatherName}</div></td><td className={`${td} tnum`}>{o.cnic}</td><td className={`${td} tnum`}>{o.phone}</td><td className={`${td} text-right`}>{o.sharePct}%</td><td className={`${td} tnum text-right`}>{pkr(Math.round((l.totalPrice * o.sharePct) / 100))}</td></tr>)}</tbody></table>
              </Panel>
            </div>
            <LandMap parcels={[l]} selectedId={l.id} height={420} />
          </div>
        </TabsContent>

        <TabsContent value="records">
          <div className="grid gap-4 lg:grid-cols-2">
            <Panel title="Sale agreement">{l.agreement ? <KeyValues cols={2} items={[["Agreement no.", l.agreement.agreementNo], ["Date", fmtDate(l.agreement.date)], ["Advance", pkr(l.agreement.advancePaid)], ["Witnesses", `${l.agreement.witness1}, ${l.agreement.witness2}`]]} /> : <p className="text-sm text-muted-foreground">Not signed yet. Still in negotiation.</p>}</Panel>
            <Panel title="Fard (record of rights)">{l.fard ? <KeyValues cols={2} items={[["Fard no.", l.fard.fardNo], ["Issued", fmtDate(l.fard.issuedOn)], ["Patwari", l.fard.patwari], ["Verified", l.fard.verified ? "Yes" : "No"], ["Remarks", l.fard.remarks]]} /> : <p className="text-sm text-muted-foreground">Fard not yet obtained from the Patwari.</p>}</Panel>
            <Panel title="Legal verification">{l.legal ? <KeyValues cols={2} items={[["Lawyer", l.legal.lawyer], ["Verified on", fmtDate(l.legal.verifiedOn)], ["Encumbrance", l.legal.encumbrance ? <StatusBadge key="e" tone="critical">Loan or stay found</StatusBadge> : "None"], ["Remarks", l.legal.remarks]]} /> : <p className="text-sm text-muted-foreground">Title search pending.</p>}</Panel>
            <Panel title="Site survey"><KeyValues cols={2} items={[["Surveyor", l.survey.surveyor], ["Surveyed on", fmtDate(l.survey.surveyedOn)], ["Soil", l.survey.soilType], ["Access", l.survey.access], ["Remarks", l.survey.remarks]]} /></Panel>
            <Panel title="Mutation (Intiqal)">{l.mutation ? <KeyValues cols={2} items={[["Intiqal no.", l.mutation.intiqalNo], ["Date", fmtDate(l.mutation.date)]]} /> : <p className="text-sm text-muted-foreground">Mutation is recorded once all payments are made.</p>}</Panel>
          </div>
        </TabsContent>

        <TabsContent value="payments">
          {approvals.filter((a) => a.status === "pending").map((a) => (
            <div key={a.id} className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300/60 bg-amber-50 px-4 py-3 text-sm dark:border-amber-800 dark:bg-amber-950/30">
              <div><div className="font-medium">{a.title} · {pkr(a.amount ?? 0)}</div><div className="mt-1"><StepTrail a={a} /></div></div>
              <ApprovalActions a={a} size="sm" />
            </div>
          ))}
          <Panel bodyClassName="p-0" title="Payment schedule to landowners">
            {l.payments.length === 0 ? <Empty title="No payment schedule" hint="A schedule is created when the sale agreement is signed." /> : (
              <table className="w-full text-[13px]">
                <thead className="bg-muted/40 text-xs text-muted-foreground"><tr><th className={th}>#</th><th className={th}>Due</th><th className={`${th} text-right`}>Amount</th><th className={th}>Status</th><th className={th}>Voucher</th><th /></tr></thead>
                <tbody className="divide-y">
                  {l.payments.map((p) => {
                    const pend = pendingInst.has(p.id);
                    const late = !p.paidDate && p.dueDate < "2026-12-06";
                    return (
                      <tr key={p.id}>
                        <td className={td}>{p.no === 0 ? "Advance" : `Instalment ${p.no}`}</td>
                        <td className={td}>{fmtDate(p.dueDate)}</td>
                        <td className={`${td} tnum text-right`}>{pkr(p.amount)}</td>
                        <td className={td}>{p.paidDate ? <StatusBadge tone="good">Paid {fmtDate(p.paidDate)}</StatusBadge> : pend ? <StatusBadge tone="warning">Awaiting approval</StatusBadge> : late ? <StatusBadge tone="critical">Overdue</StatusBadge> : <StatusBadge tone="neutral">Upcoming</StatusBadge>}</td>
                        <td className={td}>{p.voucherId ? <Link className="font-mono text-xs text-primary hover:underline" href={`/accounts/vouchers/${p.voucherId}`}>{data.vouchers.find((v) => v.id === p.voucherId)?.voucherNo}</Link> : "—"}</td>
                        <td className="px-4 py-2 text-right">{!p.paidDate && !pend && canPay && <Button size="xs" variant="outline" onClick={() => setPayId(p.id)}><Send /> Pay</Button>}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </Panel>
        </TabsContent>

        <TabsContent value="notes">
          <Panel>
            <div className="mb-4 flex gap-2"><Textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="Add a note, e.g. meeting with owners, Patwari visit…" className="min-h-16" /><Button onClick={addNote} disabled={!note.trim()}>Add</Button></div>
            <ul className="space-y-3">{[...l.notes].reverse().map((n) => <li key={n.id} className="border-l-2 border-primary/40 pl-3 text-[13px]"><div>{n.text}</div><div className="text-xs text-muted-foreground">{userName(data, n.userId)} · {fmtDateTime(n.at)}</div></li>)}</ul>
          </Panel>
        </TabsContent>

        <TabsContent value="docs">
          <Panel bodyClassName="p-0" title="Documents" action={<Button size="sm" variant="outline" render={<Link href={`/documents?land=${l.id}`} />} nativeButton={false}>Open in library</Button>}>
            {docs.length === 0 ? <Empty icon={FileText} title="No documents" /> : <ul className="divide-y">{docs.map((doc) => { const v = doc.versions.at(-1)!; return <li key={doc.id} className="flex items-center gap-3 px-5 py-2.5 text-[13px]"><FileText className="size-4 text-muted-foreground" /><div className="flex-1"><div className="font-medium">{doc.title}</div><div className="text-xs text-muted-foreground">{doc.docNo} · v{v.version} · {fmtDate(v.uploadedAt)}</div></div></li>; })}</ul>}
          </Panel>
        </TabsContent>
      </Tabs>

      <Dialog open={advance} onOpenChange={setAdvance}>
        <DialogContent>
          <DialogHeader><DialogTitle>{LAND_NEXT_LABEL[l.status]}</DialogTitle><DialogDescription>{l.code} moves from {LAND_STATUS[l.status].label} to {LAND_STATUS[LAND_STATUS_ORDER[step + 1] ?? l.status].label}.</DialogDescription></DialogHeader>
          {l.status === "negotiation" && <p className="text-sm">The agreement is signed at {pkr(l.totalPrice)}. A journal voucher records the land at cost against landowners payable, and a schedule is created: 20% advance now, the rest in 4 instalments every 2 months.</p>}
          {l.status === "agreement" && <Field label="Patwari who issued the Fard"><TextInput value={extra.patwari} onChange={(e) => setExtra({ ...extra, patwari: e.target.value })} /></Field>}
          {l.status === "fard_verified" && <Field label="Lawyer who cleared the title"><TextInput value={extra.lawyer} onChange={(e) => setExtra({ ...extra, lawyer: e.target.value })} /></Field>}
          {l.status === "payment_in_progress" && <p className="text-sm">All payments are cleared. The Intiqal (mutation) is entered in the revenue record in the society&apos;s name.</p>}
          <DialogFooter><Button variant="outline" onClick={() => setAdvance(false)}>Cancel</Button><Button onClick={doAdvance}>Confirm</Button></DialogFooter>
        </DialogContent>
      </Dialog>
      <ConfirmDialog open={!!payInst} onOpenChange={(o) => !o && setPayId(undefined)} title={`Pay ${pkr(payInst?.amount ?? 0)} to landowners?`}
        body={payInst && payInst.amount >= 5_000_000 ? "This is Rs 50 lac or more, so the payment voucher goes to the Checker and Approver before the pay order is released." : "A payment voucher is posted from the HBL main account."} confirmLabel="Create payment" onConfirm={doPay} />
      <PrintDialog open={print} onOpenChange={setPrint} title="Sale agreement">
        {l.agreement && <>
          <Letterhead title="Agreement to Sell (Iqrar Nama)" refNo={l.agreement.agreementNo} date={l.agreement.date} />
          <p className="text-[13px] leading-6">This agreement is made between the owners listed below (the Sellers) and the Society (the Buyer) for land measuring {fmtArea(l.areaKanal, l.areaMarla)} in Khasra No. {l.khasraNo}, Khewat No. {l.khewatNo}, Khatoni No. {l.khatoniNo}, Mauza {l.mauza}, Tehsil {l.tehsil}, District {l.district}, at {pkr(l.pricePerKanal)} per Kanal, for a total of {pkr(l.totalPrice)}. The Buyer has paid an advance of {pkr(l.agreement.advancePaid)}. The balance is payable as per the schedule below, after which the Sellers shall get the mutation entered in the Buyer&apos;s name.</p>
          <div className="mt-3"><PrintTable head={["Seller", "CNIC", "Share"]} rows={l.owners.map((o) => [`${o.name} S/O ${o.fatherName}`, o.cnic, `${o.sharePct}%`])} /></div>
          <div className="mt-3"><PrintTable head={["Payment", "Due date", "Amount (Rs)"]} rows={l.payments.map((p) => [p.no === 0 ? "Advance" : `Instalment ${p.no}`, fmtDate(p.dueDate), pkr(p.amount)])} /></div>
          <Signatures labels={["Seller(s)", `Witness: ${l.agreement.witness1}`, `Witness: ${l.agreement.witness2}`, "For the Society"]} />
        </>}
      </PrintDialog>
    </>
  );
}
