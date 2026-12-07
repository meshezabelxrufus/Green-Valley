"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { Check, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { useData, useStore } from "@/lib/store";
import { fmtDate, pkr } from "@/lib/format";
import { DEMO_TODAY } from "@/lib/config";
import { bookingSummary, userName } from "@/lib/selectors";
import { canDecide, currentStep, decideApproval, previewAllocation, receiveInstallmentPayment, type PaymentInput } from "@/lib/actions";
import type { ApprovalRequest, Member } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Field, Select, TextInput } from "@/components/kit";

// ───────── sub-navigation for a module ─────────
export function ModuleTabs({ tabs }: { tabs: { href: string; label: string; exact?: boolean; count?: number }[] }) {
  const pathname = usePathname();
  return (
    <div className="-mt-2 mb-5 flex gap-1 overflow-x-auto border-b no-print">
      {tabs.map((t) => {
        const active = t.exact ? pathname === t.href : pathname === t.href || pathname.startsWith(t.href + "/");
        return (
          <Link
            key={t.href}
            href={t.href}
            className={cn(
              "relative flex items-center gap-1.5 whitespace-nowrap px-3 py-2 text-sm transition-colors",
              active ? "font-medium text-foreground after:absolute after:inset-x-2 after:-bottom-px after:h-0.5 after:rounded-full after:bg-primary" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {t.label}
            {t.count !== undefined && <span className="rounded-full bg-muted px-1.5 text-[10.5px] font-semibold text-muted-foreground">{t.count}</span>}
          </Link>
        );
      })}
    </div>
  );
}

// ───────── member picker ─────────
export function MemberPicker({ value, onChange, exclude, invalid, placeholder = "Search by name, CNIC or membership no." }: { value?: string; onChange: (id: string) => void; exclude?: string[]; invalid?: boolean; placeholder?: string }) {
  const data = useData();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const blur = useRef<ReturnType<typeof setTimeout> | null>(null);
  const selected = data.members.find((m) => m.id === value);
  const results = useMemo(() => {
    const t = q.trim().toLowerCase();
    const list = data.members.filter((m) => !exclude?.includes(m.id));
    return (t ? list.filter((m) => m.name.toLowerCase().includes(t) || m.cnic.includes(t) || m.membershipNo.toLowerCase().includes(t)) : list).slice(0, 8);
  }, [q, data.members, exclude]);
  return (
    <div className="relative">
      <TextInput
        invalid={invalid}
        value={open ? q : selected ? `${selected.name} · ${selected.membershipNo}` : q}
        placeholder={placeholder}
        onFocus={() => { setOpen(true); setQ(""); }}
        onBlur={() => { blur.current = setTimeout(() => setOpen(false), 150); }}
        onChange={(e) => setQ(e.target.value)}
      />
      {open && (
        <ul className="absolute z-50 mt-1 max-h-72 w-full overflow-y-auto rounded-lg border bg-popover py-1 shadow-lg">
          {results.length === 0 && <li className="px-3 py-2 text-sm text-muted-foreground">No members found</li>}
          {results.map((m: Member) => (
            <li key={m.id}>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => { onChange(m.id); setOpen(false); }}
                className="flex w-full items-center justify-between gap-3 px-3 py-1.5 text-left text-sm hover:bg-muted"
              >
                <span className="truncate font-medium">{m.name}</span>
                <span className="shrink-0 text-xs text-muted-foreground">{m.membershipNo} · {m.cnic}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// ───────── payment fields ─────────
export const PAY_MODES = [
  { value: "bank_transfer", label: "Bank transfer / IBFT" },
  { value: "cheque", label: "Cheque" },
  { value: "pay_order", label: "Pay order" },
  { value: "cash", label: "Cash" },
] as const;

export function PaymentFields({ pay, setPay }: { pay: PaymentInput; setPay: (p: PaymentInput) => void }) {
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      <Field label="Payment mode">
        <Select value={pay.mode} onChange={(v) => setPay({ ...pay, mode: v as PaymentInput["mode"], bankGl: v === "cash" ? "1110" : pay.bankGl === "1110" ? "1120" : pay.bankGl })}>
          {PAY_MODES.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
        </Select>
      </Field>
      <Field label="Deposited to">
        <Select value={pay.bankGl} onChange={(v) => setPay({ ...pay, bankGl: v })}>
          {pay.mode === "cash" ? <option value="1110">Cash in hand</option> : (
            <>
              <option value="1120">HBL — Main Collection</option>
              <option value="1130">Meezan — Development</option>
              <option value="1140">Bank Alfalah — Utility</option>
            </>
          )}
        </Select>
      </Field>
      <Field label={pay.mode === "cash" ? "Receipt book no." : "Cheque / reference no."}>
        <TextInput value={pay.instrumentNo ?? ""} onChange={(e) => setPay({ ...pay, instrumentNo: e.target.value })} placeholder="Optional" />
      </Field>
    </div>
  );
}

// ───────── receive an instalment payment ─────────
export function ReceivePaymentDialog({ bookingId, open, onOpenChange }: { bookingId?: string; open: boolean; onOpenChange: (o: boolean) => void }) {
  const data = useData();
  const update = useStore((s) => s.update);
  const userId = useStore((s) => s.userId);
  const b = data.bookings.find((x) => x.id === bookingId);
  const sum = b ? bookingSummary(b) : null;
  const suggested = b ? b.installments.filter((i) => i.paidAmount < i.amount && i.dueDate <= DEMO_TODAY).reduce((s, i) => s + i.amount - i.paidAmount, 0) || (sum?.next ? sum.next.amount - sum.next.paidAmount : 0) : 0;
  const [amount, setAmount] = useState<string>("");
  const [pay, setPay] = useState<PaymentInput>({ mode: "bank_transfer", bankGl: "1120" });
  const amt = Number(amount || suggested);
  const prev = b ? previewAllocation(b, amt) : null;
  const surcharge = prev?.allocations.reduce((s, a) => s + a.surcharge, 0) ?? 0;
  if (!b || !sum) return null;
  const plot = data.plots.find((p) => p.id === b.plotId)!;
  const member = data.members.find((m) => m.id === b.memberId)!;

  const submit = () => {
    if (!amt || amt <= 0) return;
    let voucherNo = "";
    update((d) => { voucherNo = receiveInstallmentPayment(d, b.id, amt, pay, userId)?.voucherNo ?? ""; }, {
      action: "Posted", entity: "voucher", entityId: b.id, summary: `Instalment receipt for plot ${plot.plotNo} — ${member.name}`, newValue: pkr(amt),
    });
    toast.success(`Receipt ${voucherNo} posted`, { description: `${pkr(amt)} from ${member.name} for plot ${plot.plotNo}. Ledger, plot and dashboard updated.` });
    setAmount("");
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Receive instalment payment</DialogTitle>
          <DialogDescription>Plot {plot.plotNo} · {b.bookingNo} · {member.name}</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-3 gap-2 text-center text-xs">
          <div className="rounded-lg bg-muted px-2 py-2"><div className="text-muted-foreground">Outstanding</div><div className="tnum text-sm font-semibold">{pkr(sum.outstanding)}</div></div>
          <div className="rounded-lg bg-red-50 px-2 py-2 dark:bg-red-950/40"><div className="text-muted-foreground">Overdue now</div><div className="tnum text-sm font-semibold text-red-700 dark:text-red-300">{pkr(sum.overdue)}</div></div>
          <div className="rounded-lg bg-muted px-2 py-2"><div className="text-muted-foreground">Next due</div><div className="tnum text-sm font-semibold">{sum.next ? `${fmtDate(sum.next.dueDate)}` : "—"}</div></div>
        </div>
        <div className="space-y-3">
          <Field label="Amount received (Rs)" hint={`Suggested: ${pkr(suggested)}${surcharge ? ` + late surcharge applied automatically` : ""}`}>
            <TextInput type="number" min={1} value={amount} placeholder={String(suggested)} onChange={(e) => setAmount(e.target.value)} />
          </Field>
          <PaymentFields pay={pay} setPay={setPay} />
          {prev && prev.allocations.length > 0 && (
            <div className="rounded-lg border">
              <div className="border-b px-3 py-1.5 text-xs font-medium text-muted-foreground">This receipt will clear</div>
              <ul className="max-h-40 divide-y overflow-y-auto text-xs">
                {prev.allocations.map((a) => (
                  <li key={a.inst.id} className="flex justify-between px-3 py-1.5">
                    <span>{a.inst.label} <span className="text-muted-foreground">· due {fmtDate(a.inst.dueDate)}</span></span>
                    <span className="tnum">{pkr(a.principal)}{a.surcharge ? <span className="text-amber-700 dark:text-amber-300"> + {pkr(a.surcharge)} surcharge</span> : null}{a.principal < a.inst.amount - a.inst.paidAmount ? " (part)" : ""}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={submit} disabled={!amt || amt <= 0}>Post receipt</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ───────── approvals ─────────
export function StepTrail({ a }: { a: ApprovalRequest }) {
  const data = useData();
  return (
    <div className="flex flex-wrap items-center gap-1">
      {a.steps.map((s) => (
        <span
          key={s.level}
          title={s.userId ? `${s.label}: ${userName(data, s.userId)} · ${s.decision}${s.comment ? ` — ${s.comment}` : ""}` : `${s.label} · waiting`}
          className={cn(
            "flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[10.5px] font-medium ring-1 ring-inset",
            s.decision === "rejected" ? "bg-red-50 text-red-700 ring-red-200 dark:bg-red-950/40 dark:text-red-300 dark:ring-red-900" : s.userId ? "bg-emerald-50 text-emerald-800 ring-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-200 dark:ring-emerald-900" : "text-muted-foreground ring-border",
          )}
        >
          {s.decision === "rejected" ? <X className="size-3" /> : s.userId ? <Check className="size-3" /> : <span className="size-1.5 rounded-full bg-current opacity-50" />}
          {s.label}
        </span>
      ))}
    </div>
  );
}

export function ApprovalActions({ a, size = "xs" }: { a: ApprovalRequest; size?: "xs" | "sm" }) {
  const data = useData();
  const roleId = useStore((s) => s.roleId);
  const userId = useStore((s) => s.userId);
  const update = useStore((s) => s.update);
  const [decision, setDecision] = useState<"approved" | "rejected" | null>(null);
  const [comment, setComment] = useState("");
  const step = currentStep(a);
  if (a.status !== "pending") return <span className="text-xs text-muted-foreground capitalize">{a.status}</span>;
  if (!canDecide(data, roleId, a)) return <span className="text-[11px] text-muted-foreground">Waiting for {step?.label}</span>;
  const final = step?.level === a.levels;
  const confirm = () => {
    const d = decision!;
    update((draft) => decideApproval(draft, a.id, userId, d, comment), {
      action: d === "approved" ? "Approved" : "Rejected", entity: a.ref.kind, entityId: a.ref.id, summary: `${step?.label}: ${a.title}`,
      oldValue: "Pending", newValue: d === "approved" ? (final ? "Approved (final)" : `${step?.label} approved`) : "Rejected",
    });
    toast.success(d === "rejected" ? "Request rejected" : final ? "Approved — changes posted" : `${step?.label} step approved`, { description: a.title });
    setDecision(null);
    setComment("");
  };
  return (
    <>
      <div className="flex gap-1.5">
        <Button size={size} variant="outline" onClick={() => setDecision("rejected")}><X /> Reject</Button>
        <Button size={size} onClick={() => setDecision("approved")}><Check /> {step?.label === "Checker" ? "Check" : "Approve"}</Button>
      </div>
      <Dialog open={!!decision} onOpenChange={(o) => !o && setDecision(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{decision === "rejected" ? "Reject request" : step?.label === "Checker" ? "Check request" : "Approve request"}</DialogTitle>
            <DialogDescription>{a.title}</DialogDescription>
          </DialogHeader>
          {a.amount ? <div className="text-sm">Amount: <span className="tnum font-semibold">{pkr(a.amount)}</span></div> : null}
          <StepTrail a={a} />
          {decision === "approved" && final && (
            <p className="rounded-lg bg-secondary px-3 py-2 text-xs text-secondary-foreground">
              This is the final approval. {a.type === "transfer" ? "Ownership will move to the new member and the transfer fee will be posted." : a.type === "possession" ? "The plot will be marked as possession given." : "The voucher will be posted to the ledger."}
            </p>
          )}
          <Textarea placeholder={decision === "rejected" ? "Reason for rejection (required)" : "Comment (optional)"} value={comment} onChange={(e) => setComment(e.target.value)} />
          <DialogFooter>
            <Button variant="outline" onClick={() => setDecision(null)}>Cancel</Button>
            <Button variant={decision === "rejected" ? "destructive" : "default"} disabled={decision === "rejected" && !comment.trim()} onClick={confirm}>
              {decision === "rejected" ? "Reject" : "Confirm"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function ConfirmDialog({ open, onOpenChange, title, body, confirmLabel = "Confirm", destructive, onConfirm }: { open: boolean; onOpenChange: (o: boolean) => void; title: string; body: React.ReactNode; confirmLabel?: string; destructive?: boolean; onConfirm: () => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{body}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button variant={destructive ? "destructive" : "default"} onClick={() => { onConfirm(); onOpenChange(false); }}>{confirmLabel}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export const instStatus = (i: { amount: number; paidAmount: number; dueDate: string }) =>
  i.paidAmount >= i.amount ? "paid" : i.dueDate < DEMO_TODAY ? (i.paidAmount > 0 ? "part" : "overdue") : i.paidAmount > 0 ? "part" : i.dueDate <= DEMO_TODAY ? "due" : "upcoming";
