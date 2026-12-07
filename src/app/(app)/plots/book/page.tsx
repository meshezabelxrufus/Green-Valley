"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Check, CheckCircle2, ChevronLeft, ChevronRight, FileText, Printer, Search } from "lucide-react";
import { useData, useStore } from "@/lib/store";
import { fmtDate, pkr } from "@/lib/format";
import { DEMO_TODAY } from "@/lib/config";
import { buildInstallments, createBooking, createMember, issueAllotment, type PaymentInput } from "@/lib/actions";
import type { Plot } from "@/lib/types";
import { PageHeader, Panel, PlotStatusBadge } from "@/components/common";
import { Field, PrintDialog, Select, TextInput } from "@/components/kit";
import { MemberPicker, PaymentFields } from "@/components/shared";
import { AllotmentLetterDoc, BookingFormDoc } from "@/components/print-docs";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const STEPS = ["Plot", "Member", "Payment plan", "Review & pay"];
const CNIC_RE = /^\d{5}-\d{7}-\d$/;
const PHONE_RE = /^03\d{2}-\d{7}$/;

export default function BookingWizard() {
  const data = useData();
  const update = useStore((s) => s.update);
  const userId = useStore((s) => s.userId);
  const [step, setStep] = useState(0);
  const [plotId, setPlotId] = useState<string>();
  const [memberId, setMemberId] = useState<string>();
  const [planId, setPlanId] = useState("pp2");
  const [q, setQ] = useState("");
  const [sizeF, setSizeF] = useState("");
  const [newMember, setNewMember] = useState(false);
  const [nm, setNm] = useState({ name: "", guardianType: "S/O", guardianName: "", cnic: "", phone: "", address: "", city: "Lahore", gender: "male" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [receiveDown, setReceiveDown] = useState(true);
  const [pay, setPay] = useState<PaymentInput>({ mode: "pay_order", bankGl: "1120" });
  const [doneId, setDoneId] = useState<string | null>(null);
  const [print, setPrint] = useState<"booking" | "allotment" | null>(null);

  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    const pl = p.get("plot"), mem = p.get("member");
    if (pl) { setPlotId(pl); setStep(mem ? 2 : 1); }
    if (mem) setMemberId(mem);
  }, []);

  const plot = data.plots.find((p) => p.id === plotId);
  const member = data.members.find((m) => m.id === memberId);
  const plan = data.paymentPlans.find((p) => p.id === planId)!;
  const choices = useMemo(() => {
    const t = q.trim().toLowerCase();
    return data.plots.filter((p) => (p.status === "available" || p.status === "reserved") && (!sizeF || p.size === sizeF) && (!t || p.plotNo.toLowerCase().includes(t) || p.street.toLowerCase().includes(t))).slice(0, 60);
  }, [data.plots, q, sizeF]);
  const preview = plot ? buildInstallments("preview", plan, DEMO_TODAY, plot.price - Math.round((plot.price * plan.discountPct) / 100 / 1000) * 1000) : [];
  const done = data.bookings.find((b) => b.id === doneId);

  const validateMember = () => {
    const e: Record<string, string> = {};
    if (nm.name.trim().length < 3) e.name = "Enter the full name";
    if (nm.guardianName.trim().length < 3) e.guardianName = "Enter father/husband name";
    if (!CNIC_RE.test(nm.cnic)) e.cnic = "Format: 35202-1234567-1";
    else if (data.members.some((m) => m.cnic === nm.cnic)) e.cnic = "A member with this CNIC already exists";
    if (!PHONE_RE.test(nm.phone)) e.phone = "Format: 0300-1234567";
    if (nm.address.trim().length < 5) e.address = "Enter the address";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const next = () => {
    if (step === 1 && newMember) {
      if (!validateMember()) return;
      let id = "";
      update((d) => { id = createMember(d, { ...nm, guardianType: nm.guardianType as "S/O", gender: nm.gender as "male", dob: "1985-01-01", occupation: "—", family: [], nominees: [], kycDone: ["CNIC copy (front & back)"] }).id; }, { action: "Created", entity: "member", entityId: "new", summary: `Member ${nm.name} registered from booking` });
      setMemberId(id);
      setNewMember(false);
      toast.success(`Member ${nm.name} registered`);
    }
    setStep((s) => s + 1);
  };

  const confirm = () => {
    if (!plot || !memberId) return;
    let id = "";
    update((d) => { id = createBooking(d, { plotId: plot.id, memberId, planId, downPayment: receiveDown ? pay : null }, userId).id; }, {
      action: "Created", entity: "booking", entityId: plot.id, summary: `Booking for plot ${plot.plotNo} — ${member?.name ?? ""}`, newValue: pkr(plot.price),
    });
    setDoneId(id);
    toast.success("Booking confirmed", { description: `Plot ${plot.plotNo} booked. Instalment schedule created${receiveDown ? " and down payment posted" : ""}.` });
  };

  if (done) {
    const p = data.plots.find((x) => x.id === done.plotId)!;
    return (
      <>
        <PageHeader title="Booking confirmed" />
        <Panel className="mx-auto max-w-2xl">
          <div className="flex flex-col items-center gap-3 py-4 text-center">
            <CheckCircle2 className="size-12 text-[var(--good)]" />
            <div className="text-lg font-semibold">{done.bookingNo} · Plot {p.plotNo}</div>
            <p className="max-w-md text-sm text-muted-foreground">
              {data.members.find((m) => m.id === done.memberId)?.name} · {pkr(done.netPrice)} · {done.installments.length} entries in the schedule.
              {done.installments[0].paidAmount > 0 ? ` Down payment of ${pkr(done.installments[0].paidAmount)} posted to accounts.` : " Down payment not yet received."}
            </p>
            <div className="mt-2 flex flex-wrap justify-center gap-2">
              <Button variant="outline" onClick={() => setPrint("booking")}><Printer /> Print booking form</Button>
              {done.allotmentLetterNo ? (
                <Button variant="outline" onClick={() => setPrint("allotment")}><Printer /> Print allotment letter</Button>
              ) : (
                <Button variant="outline" disabled={done.installments[0].paidAmount < done.installments[0].amount} onClick={() => { update((d) => issueAllotment(d, done.id, userId), { action: "Created", entity: "booking", entityId: done.id, summary: `Allotment letter issued for plot ${p.plotNo}` }); setPrint("allotment"); }}>
                  <FileText /> Issue allotment letter
                </Button>
              )}
              <Button render={<Link href={`/plots/${p.id}`} />} nativeButton={false}>Open plot file <ChevronRight /></Button>
            </div>
          </div>
        </Panel>
        <PrintDialog open={!!print} onOpenChange={(o) => !o && setPrint(null)} title={print === "booking" ? "Booking form" : "Allotment letter"}>
          {print === "booking" ? <BookingFormDoc d={data} b={done} /> : done.allotmentLetterNo ? <AllotmentLetterDoc d={data} b={done} /> : null}
        </PrintDialog>
      </>
    );
  }

  return (
    <>
      <PageHeader title="New booking" description="Book a plot for a member and generate the payment schedule." />
      <ol className="mb-5 flex flex-wrap items-center gap-2">
        {STEPS.map((s, i) => (
          <li key={s} className="flex items-center gap-2">
            <span className={cn("flex size-7 items-center justify-center rounded-full text-xs font-semibold", i < step ? "bg-primary text-primary-foreground" : i === step ? "bg-primary/15 text-primary ring-2 ring-primary" : "bg-muted text-muted-foreground")}>
              {i < step ? <Check className="size-3.5" /> : i + 1}
            </span>
            <span className={cn("text-sm", i === step ? "font-medium" : "text-muted-foreground")}>{s}</span>
            {i < STEPS.length - 1 && <span className="mx-1 h-px w-8 bg-border" />}
          </li>
        ))}
      </ol>

      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        <Panel>
          {step === 0 && (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-2">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                  <TextInput className="pl-9" placeholder="Plot no. or street" value={q} onChange={(e) => setQ(e.target.value)} />
                </div>
                <Select className="w-48" value={sizeF} onChange={setSizeF}>
                  <option value="">All sizes</option>
                  {[...new Set(data.plots.map((p) => p.size))].map((s) => <option key={s}>{s}</option>)}
                </Select>
              </div>
              <div className="grid max-h-[460px] gap-2 overflow-y-auto sm:grid-cols-2 xl:grid-cols-3">
                {choices.map((p: Plot) => (
                  <button key={p.id} onClick={() => setPlotId(p.id)} className={cn("rounded-lg border p-3 text-left transition-colors", plotId === p.id ? "border-primary bg-secondary ring-2 ring-primary/20" : "hover:border-ring/40")}>
                    <div className="flex items-center justify-between"><span className="font-semibold">{p.plotNo}</span><PlotStatusBadge status={p.status} /></div>
                    <div className="mt-1 text-xs text-muted-foreground">{p.size} · {p.street}</div>
                    <div className="tnum mt-1 text-sm font-medium">{pkr(p.price)}</div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-4">
              <div className="flex gap-2">
                <Button variant={newMember ? "outline" : "default"} size="sm" onClick={() => setNewMember(false)}>Existing member</Button>
                <Button variant={newMember ? "default" : "outline"} size="sm" onClick={() => setNewMember(true)}>Register new member</Button>
              </div>
              {!newMember ? (
                <Field label="Member"><MemberPicker value={memberId} onChange={setMemberId} /></Field>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Full name" error={errors.name}><TextInput invalid={!!errors.name} value={nm.name} onChange={(e) => setNm({ ...nm, name: e.target.value })} /></Field>
                  <div className="grid grid-cols-[90px_1fr] gap-2">
                    <Field label="Relation"><Select value={nm.guardianType} onChange={(v) => setNm({ ...nm, guardianType: v, gender: v === "S/O" ? "male" : "female" })}><option>S/O</option><option>D/O</option><option>W/O</option></Select></Field>
                    <Field label="Father / husband name" error={errors.guardianName}><TextInput invalid={!!errors.guardianName} value={nm.guardianName} onChange={(e) => setNm({ ...nm, guardianName: e.target.value })} /></Field>
                  </div>
                  <Field label="CNIC" error={errors.cnic}><TextInput invalid={!!errors.cnic} placeholder="35202-1234567-1" value={nm.cnic} onChange={(e) => setNm({ ...nm, cnic: e.target.value })} /></Field>
                  <Field label="Mobile" error={errors.phone}><TextInput invalid={!!errors.phone} placeholder="0300-1234567" value={nm.phone} onChange={(e) => setNm({ ...nm, phone: e.target.value })} /></Field>
                  <Field label="Address" error={errors.address} className="sm:col-span-2"><TextInput invalid={!!errors.address} value={nm.address} onChange={(e) => setNm({ ...nm, address: e.target.value })} /></Field>
                  <Field label="City"><TextInput value={nm.city} onChange={(e) => setNm({ ...nm, city: e.target.value })} /></Field>
                </div>
              )}
            </div>
          )}

          {step === 2 && plot && (
            <div className="grid gap-3 sm:grid-cols-2">
              {data.paymentPlans.map((p) => {
                const net = plot.price - Math.round((plot.price * p.discountPct) / 100 / 1000) * 1000;
                const inst = buildInstallments("x", p, DEMO_TODAY, net);
                return (
                  <button key={p.id} onClick={() => setPlanId(p.id)} className={cn("rounded-xl border p-4 text-left transition-colors", planId === p.id ? "border-primary bg-secondary ring-2 ring-primary/20" : "hover:border-ring/40")}>
                    <div className="font-semibold">{p.name}</div>
                    <div className="mt-2 space-y-1 text-xs text-muted-foreground">
                      <div className="flex justify-between"><span>Down payment</span><span className="tnum font-medium text-foreground">{pkr(inst[0].amount)}</span></div>
                      {p.count > 0 && <div className="flex justify-between"><span>{p.count} × {p.everyMonths === 1 ? "monthly" : p.everyMonths === 3 ? "quarterly" : "half-yearly"}</span><span className="tnum font-medium text-foreground">{pkr(inst[1].amount)}</span></div>}
                      {p.milestones.map((m) => <div key={m.label} className="flex justify-between"><span>{m.label}</span><span className="tnum font-medium text-foreground">{m.pct}%</span></div>)}
                      <div className="flex justify-between border-t pt-1"><span>Net price</span><span className="tnum font-semibold text-foreground">{pkr(net)}</span></div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {step === 3 && plot && member && (
            <div className="space-y-4">
              <div>
                <div className="mb-2 text-sm font-medium">Payment schedule preview</div>
                <div className="max-h-56 overflow-y-auto rounded-lg border">
                  <table className="w-full text-xs">
                    <tbody className="divide-y">
                      {preview.map((i) => (
                        <tr key={i.id}><td className="px-3 py-1.5">{i.label}</td><td className="px-3 py-1.5 text-muted-foreground">{fmtDate(i.dueDate)}</td><td className="tnum px-3 py-1.5 text-right">{pkr(i.amount)}</td></tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" className="size-4 accent-[var(--primary)]" checked={receiveDown} onChange={(e) => setReceiveDown(e.target.checked)} />
                Down payment of <b className="tnum">{pkr(preview[0]?.amount ?? 0)}</b> received now
              </label>
              {receiveDown && <PaymentFields pay={pay} setPay={setPay} />}
            </div>
          )}

          <div className="mt-6 flex justify-between border-t pt-4">
            <Button variant="outline" disabled={step === 0} onClick={() => setStep((s) => s - 1)}><ChevronLeft /> Back</Button>
            {step < 3 ? (
              <Button disabled={(step === 0 && !plotId) || (step === 1 && !newMember && !memberId)} onClick={next}>Continue <ChevronRight /></Button>
            ) : (
              <Button onClick={confirm}><Check /> Confirm booking</Button>
            )}
          </div>
        </Panel>

        <Panel title="Summary" className="self-start">
          <dl className="space-y-3 text-sm">
            <div><dt className="text-xs text-muted-foreground">Plot</dt><dd className="font-medium">{plot ? `${plot.plotNo} · ${plot.size}` : "—"}</dd>{plot && <dd className="text-xs text-muted-foreground">{plot.street}, Block {plot.block}</dd>}</div>
            <div><dt className="text-xs text-muted-foreground">Price</dt><dd className="tnum font-medium">{plot ? pkr(plot.price) : "—"}</dd></div>
            <div><dt className="text-xs text-muted-foreground">Member</dt><dd className="font-medium">{member ? member.name : "—"}</dd>{member && <dd className="text-xs text-muted-foreground">{member.membershipNo} · {member.cnic}</dd>}</div>
            <div><dt className="text-xs text-muted-foreground">Plan</dt><dd className="font-medium">{step >= 2 ? plan.name : "—"}</dd></div>
          </dl>
        </Panel>
      </div>
    </>
  );
}
