"use client";

import Link from "next/link";
import { AlertTriangle, ArrowRight, Bell, Home, MessageSquareWarning } from "lucide-react";
import { useData } from "@/lib/store";
import { usePortal } from "@/lib/portal";
import { DEMO_TODAY } from "@/lib/config";
import { fmtDate, fmtMonth, pkr } from "@/lib/format";
import { PLOT_STATUS, SERVICE_STATUS } from "@/lib/status";
import { bookingSummary } from "@/lib/selectors";
import { PlotStatusBadge, StatusBadge } from "@/components/common";
import { PortalCard } from "@/components/portal";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";

export default function PortalHome() {
  const data = useData();
  const memberId = usePortal((s) => s.memberId)!;
  const m = data.members.find((x) => x.id === memberId)!;
  const plots = data.plots.filter((p) => p.memberId === m.id && p.status !== "reserved");
  const bookings = data.bookings.filter((b) => b.memberId === m.id && b.status === "active");
  const sums = bookings.map((b) => ({ b, s: bookingSummary(b) }));
  const overdue = sums.reduce((a, x) => a + x.s.overdue, 0);
  const bills = data.bills.filter((b) => b.memberId === m.id && b.status !== "paid");
  const billDue = bills.reduce((a, b) => a + b.total - b.paidAmount, 0);
  const next = sums.map((x) => x.s.next).filter(Boolean).sort((a, b) => a!.dueDate.localeCompare(b!.dueDate))[0];
  const tickets = data.serviceRequests.filter((s) => s.memberId === m.id && s.status !== "resolved");
  const notices = data.notices.filter((n) => n.memberId === m.id && n.status === "sent");
  const ballot = data.ballots.find((b) => b.status === "scheduled" && b.memberIds.includes(m.id));
  const hour = new Date().getHours();

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold">{hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening"}, {m.name.split(" ")[0]}</h1>
        <p className="text-sm text-muted-foreground">{fmtDate(DEMO_TODAY)} · Membership {m.membershipNo}</p>
      </div>

      {(overdue > 0 || notices.length > 0) && (
        <div className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm dark:border-red-900 dark:bg-red-950/40">
          <AlertTriangle className="mt-0.5 size-5 shrink-0 text-red-600" />
          <div className="flex-1">
            {overdue > 0 && <div><b>{pkr(overdue)}</b> in instalments is overdue. A late surcharge is added to overdue amounts.</div>}
            {notices.length > 0 && <div className="mt-1">You have {notices.length} legal notice{notices.length > 1 ? "s" : ""} from the society. Reply by {fmtDate(notices[0].replyBy)}.</div>}
          </div>
          {overdue > 0 && <Button size="sm" render={<Link href="/portal/payments" />} nativeButton={false}>Pay now</Button>}
        </div>
      )}
      {ballot && <div className="flex items-center gap-3 rounded-2xl border border-sky-200 bg-sky-50 p-4 text-sm dark:border-sky-900 dark:bg-sky-950/40"><Bell className="size-5 text-sky-600" />Your file is in <b>{ballot.name}</b>, scheduled for {fmtDate(ballot.scheduledFor)}. Your plot number will appear here after the ballot.</div>}

      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        <PortalCard><div className="text-xs text-muted-foreground">Overdue</div><div className={`tnum mt-1 text-base font-semibold sm:text-2xl ${overdue ? "text-red-600 dark:text-red-400" : ""}`}>{pkr(overdue)}</div></PortalCard>
        <PortalCard><div className="text-xs text-muted-foreground">Next instalment</div><div className="tnum mt-1 text-base font-semibold sm:text-2xl">{next ? pkr(next.amount - next.paidAmount) : "—"}</div><div className="text-xs text-muted-foreground">{next ? `Due ${fmtDate(next.dueDate)}` : "Nothing upcoming"}</div></PortalCard>
        <PortalCard><div className="text-xs text-muted-foreground">Bills due</div><div className="tnum mt-1 text-base font-semibold sm:text-2xl">{pkr(billDue)}</div><div className="text-xs text-muted-foreground">{bills.length ? `${bills.length} unpaid` : "All paid"}</div></PortalCard>
      </div>

      <PortalCard title="My plots" action={<Link href="/portal/payments" className="flex items-center gap-1 text-xs text-primary hover:underline">Instalments <ArrowRight className="size-3" /></Link>}>
        {plots.length === 0 ? <p className="text-sm text-muted-foreground">No plots allotted yet.</p> : (
          <div className="grid gap-3 sm:grid-cols-2">
            {plots.map((p) => {
              const x = sums.find((y) => y.b.plotId === p.id);
              return (
                <div key={p.id} className="rounded-xl border p-4">
                  <div className="flex items-start justify-between gap-2"><div><div className="text-lg font-semibold">{p.plotNo}</div><div className="text-xs text-muted-foreground">{p.size} · {p.street}, Block {p.block}</div></div><PlotStatusBadge status={p.status} /></div>
                  {x ? <div className="mt-3"><div className="mb-1 flex justify-between text-xs"><span>{pkr(x.s.paid)} paid</span><span className="text-muted-foreground">{x.s.pctPaid}% of {pkr(x.b.netPrice)}</span></div><Progress value={x.s.pctPaid} /></div>
                    : <div className="mt-3 text-xs text-muted-foreground">{p.status === "possession" ? `Fully paid · possession on ${fmtDate(p.possessionDate)}` : PLOT_STATUS[p.status].label}</div>}
                  {p.occupied && <div className="mt-2 flex items-center gap-1 text-xs text-muted-foreground"><Home className="size-3" /> House occupied</div>}
                </div>
              );
            })}
          </div>
        )}
      </PortalCard>

      <div className="grid gap-4 md:grid-cols-2">
        <PortalCard title="Latest bills" action={<Link href="/portal/bills" className="text-xs text-primary hover:underline">All bills</Link>}>
          {data.bills.filter((b) => b.memberId === m.id).length === 0 ? <p className="text-sm text-muted-foreground">Bills start once you take possession.</p> : (
            <ul className="divide-y text-sm">{data.bills.filter((b) => b.memberId === m.id).slice(-4).reverse().map((b) => <li key={b.id} className="flex items-center justify-between py-2"><span>{fmtMonth(b.month)}</span><span className="tnum">{pkr(b.total)}</span><StatusBadge tone={b.status === "paid" ? "good" : b.dueDate < DEMO_TODAY ? "critical" : "warning"}>{b.status === "paid" ? "Paid" : b.dueDate < DEMO_TODAY ? "Overdue" : "Due " + fmtDate(b.dueDate)}</StatusBadge></li>)}</ul>
          )}
        </PortalCard>
        <PortalCard title="Complaints" action={<Button size="xs" variant="outline" render={<Link href="/portal/complaints?new=1" />} nativeButton={false}><MessageSquareWarning /> New</Button>}>
          {tickets.length === 0 ? <p className="text-sm text-muted-foreground">No open complaints.</p> : (
            <ul className="divide-y text-sm">{tickets.map((t) => <li key={t.id}><Link href={`/portal/complaints?id=${t.id}`} className="flex items-center justify-between gap-2 py-2 hover:text-primary"><span className="truncate">{t.subject}</span><StatusBadge tone={SERVICE_STATUS[t.status].tone}>{SERVICE_STATUS[t.status].label}</StatusBadge></Link></li>)}</ul>
          )}
        </PortalCard>
      </div>
    </div>
  );
}
