"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import {
  AlertTriangle, ArrowRight, CalendarClock, Check, ClipboardCheck, FileWarning, Gavel, Grid3x3, HandCoins, Map as MapIcon, Plus, Wrench, X, UserCheck,
} from "lucide-react";
import { useData, useStore } from "@/lib/store";
import { DEMO_TODAY } from "@/lib/config";
import { fmtDate, fmtDateTime, parseISO, pkr, pkrShort } from "@/lib/format";
import {
  collectionsThisMonth, hearingsWithin, landSummary, memberName, monthlyCollections, openCases, openService,
  overdueInstallments, plotCounts, plotStatusByBlock, recoveryAging, topDefaulters, userName,
} from "@/lib/selectors";
import { canDecide, currentStep, decideApproval } from "@/lib/actions";
import { PLOT_STATUS, PLOT_STATUS_ORDER } from "@/lib/status";
import { ROLE_LABEL } from "@/lib/nav";
import type { ApprovalRequest, DemoData, RoleId } from "@/lib/types";
import { PageHeader, Panel, StatusBadge } from "@/components/common";
import { AgingChart, CollectionsChart, LandStageChart, PlotsByBlockChart } from "@/components/charts";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

function Kpi({ label, value, sub, icon: Icon, href, children, tone }: { label: string; value: React.ReactNode; sub?: React.ReactNode; icon: React.ComponentType<{ className?: string }>; href?: string; children?: React.ReactNode; tone?: "critical" }) {
  const body = (
    <div className="group flex h-full flex-col rounded-xl border bg-card p-4 transition-colors hover:border-ring/40">
      <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
        {label}
        <Icon className={cn("size-4", tone === "critical" ? "text-red-600" : "text-muted-foreground/70")} />
      </div>
      <div className="mt-2 text-[1.65rem] font-semibold leading-none tracking-tight">{value}</div>
      {sub && <div className="mt-1.5 text-xs text-muted-foreground">{sub}</div>}
      {children && <div className="mt-auto pt-3">{children}</div>}
    </div>
  );
  return href ? <Link href={href}>{body}</Link> : body;
}

function StepTrail({ a }: { a: ApprovalRequest }) {
  return (
    <div className="flex items-center gap-1">
      {a.steps.map((s) => (
        <span
          key={s.level}
          title={s.userId ? `${s.label} · ${s.decision}` : `${s.label} · waiting`}
          className={cn(
            "flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[10.5px] font-medium ring-1 ring-inset",
            s.decision === "rejected" ? "bg-red-50 text-red-700 ring-red-200" : s.userId ? "bg-emerald-50 text-emerald-800 ring-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-200 dark:ring-emerald-900" : "text-muted-foreground ring-border",
          )}
        >
          {s.userId ? <Check className="size-3" /> : <span className="size-1.5 rounded-full bg-current opacity-50" />}
          {s.label}
        </span>
      ))}
    </div>
  );
}

function ApprovalRow({ a, onDecide }: { a: ApprovalRequest; onDecide: (a: ApprovalRequest, d: "approved" | "rejected") => void }) {
  const data = useData();
  const roleId = useStore((s) => s.roleId);
  const step = currentStep(a);
  const allowed = canDecide(data, roleId, a);
  return (
    <li className="py-3">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300">
          <ClipboardCheck className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="text-[13px] font-medium leading-snug">{a.title}</div>
          <div className="mt-0.5 text-xs text-muted-foreground">
            {a.amount ? <span className="tnum font-medium text-foreground/80">{pkr(a.amount)}</span> : null}
            {a.amount ? " · " : ""}by {userName(data, a.requestedBy)} · {fmtDate(a.requestedAt)}
          </div>
          <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2">
            <StepTrail a={a} />
            {allowed ? (
              <div className="flex gap-1.5">
                <Button size="xs" variant="outline" onClick={() => onDecide(a, "rejected")}><X /> Reject</Button>
                <Button size="xs" onClick={() => onDecide(a, "approved")}><Check /> {step?.label === "Checker" ? "Check" : "Approve"}</Button>
              </div>
            ) : (
              <span className="text-[11px] text-muted-foreground">Waiting for {step?.label}</span>
            )}
          </div>
        </div>
      </div>
    </li>
  );
}

type Item = { key: string; icon: React.ComponentType<{ className?: string }>; title: string; sub: string; href: string; tone?: "critical" | "warning" };

function attentionItems(d: DemoData, roleId: RoleId): Item[] {
  const items: Item[] = [];
  const add = (i: Item) => items.push(i);
  const hearings = hearingsWithin(d, 7);
  const newSr = d.serviceRequests.filter((s) => s.status === "new");
  const overdue = overdueInstallments(d);
  const over90 = overdue.filter((o) => o.days > 90);
  const kycPending = d.members.filter((m) => m.kyc.status === "pending" || m.kyc.status === "partial");
  const reserved = d.plots.filter((p) => p.status === "reserved");
  const ballot = d.ballots.find((b) => b.status === "scheduled");
  const landDue = d.land.flatMap((l) => l.payments.filter((p) => !p.paidDate && p.dueDate <= DEMO_TODAY).map((p) => ({ l, p })));
  const awaitingVerify = d.land.filter((l) => l.status === "agreement" || l.status === "fard_verified");
  const noticesOpen = d.notices.filter((n) => n.status === "sent" && n.replyBy && n.replyBy < DEMO_TODAY);
  const billsOverdue = d.bills.filter((b) => b.status === "overdue");

  const legal = () => {
    if (hearings.length) add({ key: "h", icon: Gavel, title: `${hearings.length} court hearings in the next 7 days`, sub: hearings.slice(0, 2).map((c) => `${fmtDate(c.nextHearing)} · ${c.caseNo}`).join("  ·  "), href: "/legal", tone: "warning" });
    if (noticesOpen.length) add({ key: "n", icon: FileWarning, title: `${noticesOpen.length} legal notices past their reply date`, sub: "No reply received — consider escalation", href: "/legal/notices" });
  };
  const finance = () => {
    if (over90.length) add({ key: "o90", icon: AlertTriangle, title: `${over90.length} instalments overdue by 90+ days`, sub: `${pkr(over90.reduce((s, o) => s + o.inst.amount - o.inst.paidAmount, 0))} outstanding`, href: "/billing/recovery", tone: "critical" });
    if (billsOverdue.length) add({ key: "bo", icon: HandCoins, title: `${billsOverdue.length} maintenance bills overdue`, sub: `${pkr(billsOverdue.reduce((s, b) => s + b.total, 0))} unpaid`, href: "/billing" });
  };
  const sales = () => {
    if (ballot) add({ key: "bal", icon: CalendarClock, title: `${ballot.name} on ${fmtDate(ballot.scheduledFor)}`, sub: `${ballot.memberIds.length} files waiting for plot numbers`, href: "/plots/ballot" });
    if (reserved.length) add({ key: "res", icon: Grid3x3, title: `${reserved.length} plots on 7-day reservation`, sub: "Convert to booking or release", href: "/plots?status=reserved" });
  };
  const desk = () => {
    if (newSr.length) add({ key: "sr", icon: Wrench, title: `${newSr.length} new complaints not yet assigned`, sub: newSr.slice(0, 2).map((s) => s.subject).join(" · "), href: "/service", tone: "critical" });
    if (kycPending.length) add({ key: "kyc", icon: UserCheck, title: `${kycPending.length} members with incomplete KYC`, sub: "Documents missing from file", href: "/members?kyc=incomplete" });
  };
  const landWork = () => {
    if (landDue.length) add({ key: "ld", icon: HandCoins, title: `${landDue.length} landowner instalments due`, sub: `${pkr(landDue.reduce((s, x) => s + x.p.amount, 0))} payable`, href: "/land", tone: "warning" });
    if (awaitingVerify.length) add({ key: "av", icon: MapIcon, title: `${awaitingVerify.length} parcels awaiting Fard / legal verification`, sub: awaitingVerify.map((l) => l.code).join(", "), href: "/land/pipeline" });
  };

  const byRole: Record<RoleId, (() => void)[]> = {
    super_admin: [finance, legal, desk, sales, landWork],
    accountant: [finance, landWork],
    sales_officer: [sales, desk],
    land_officer: [landWork],
    legal_officer: [legal],
    front_desk: [desk],
  };
  byRole[roleId].forEach((f) => f());
  return items;
}

const APPROVAL_TYPES_FOR: Record<RoleId, ApprovalRequest["type"][]> = {
  super_admin: ["voucher", "land_payment", "transfer", "possession", "booking_discount", "noc"],
  accountant: ["voucher", "land_payment", "transfer"],
  sales_officer: ["transfer", "possession", "booking_discount"],
  land_officer: ["land_payment"],
  legal_officer: ["noc", "transfer"],
  front_desk: [],
};

export default function DashboardPage() {
  const data = useData();
  const roleId = useStore((s) => s.roleId);
  const userId = useStore((s) => s.userId);
  const update = useStore((s) => s.update);
  const [deciding, setDeciding] = useState<{ a: ApprovalRequest; d: "approved" | "rejected" } | null>(null);
  const [comment, setComment] = useState("");

  const m = useMemo(() => {
    const overdue = overdueInstallments(data);
    return {
      land: landSummary(data),
      plots: plotCounts(data),
      coll: collectionsThisMonth(data),
      monthly: monthlyCollections(data),
      byBlock: plotStatusByBlock(data),
      aging: recoveryAging(data),
      overdueCount: overdue.length,
      overdueAmount: overdue.reduce((s, o) => s + o.inst.amount - o.inst.paidAmount, 0),
      cases: openCases(data),
      hearingsWeek: hearingsWithin(data, 7),
      service: openService(data),
      defaulters: topDefaulters(data, 6),
    };
  }, [data]);

  const pending = data.approvals.filter((a) => a.status === "pending" && APPROVAL_TYPES_FOR[roleId].includes(a.type));
  const items = attentionItems(data, roleId);
  const user = data.users.find((u) => u.id === userId)!;
  const hour = new Date().getHours();
  const greet = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const today = parseISO(DEMO_TODAY).toLocaleDateString("en-GB", { weekday: "long", day: "2-digit", month: "long", year: "numeric", timeZone: "UTC" });
  const collPct = Math.round((m.coll.current / m.coll.target) * 100);
  const expectedPct = Math.round((m.coll.dayOfMonth / m.coll.daysInMonth) * 100);

  const confirm = () => {
    if (!deciding) return;
    const { a, d } = deciding;
    const step = currentStep(a);
    const final = d === "approved" && step?.level === a.levels;
    update((draft) => decideApproval(draft, a.id, userId, d, comment), {
      action: d === "approved" ? "Approved" : "Rejected", entity: a.ref.kind, entityId: a.ref.id, summary: `${step?.label}: ${a.title}`,
      oldValue: "Pending", newValue: d === "approved" ? (final ? "Approved (final)" : `${step?.label} approved`) : "Rejected",
    });
    toast.success(d === "rejected" ? "Request rejected" : final ? "Approved — changes posted" : `${step?.label} step approved`, {
      description: final && a.type === "voucher" ? "Voucher posted to the ledger." : final && a.type === "transfer" ? "Ownership moved, fee and receivable posted." : final && a.type === "possession" ? "Plot marked as possession given." : a.title,
    });
    setDeciding(null);
    setComment("");
  };

  return (
    <>
      <PageHeader
        title={`${greet}, ${user.name.split(" ")[0]}`}
        description={<>{today} · <span className="text-foreground/70">{ROLE_LABEL[roleId]}</span></>}
        actions={
          <>
            {(roleId === "super_admin" || roleId === "sales_officer") && (
              <Button render={<Link href="/plots/book" />} nativeButton={false}><Plus /> New booking</Button>
            )}
            {(roleId === "super_admin" || roleId === "accountant") && (
              <Button variant="outline" render={<Link href="/accounts/receive" />} nativeButton={false}><HandCoins /> Receive payment</Button>
            )}
            {roleId === "front_desk" && <Button render={<Link href="/service/new" />} nativeButton={false}><Plus /> Log complaint</Button>}
            {roleId === "land_officer" && <Button render={<Link href="/land/new" />} nativeButton={false}><Plus /> Add land parcel</Button>}
            {roleId === "legal_officer" && <Button render={<Link href="/legal/new" />} nativeButton={false}><Plus /> New case</Button>}
          </>
        }
      />

      {/* KPI row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi label="Collections this month" icon={HandCoins} href="/accounts" value={pkrShort(m.coll.current)} sub={<>of {pkrShort(m.coll.target)} target · last month {pkrShort(m.coll.previous)}</>}>
          <Progress value={Math.min(100, collPct)} className="h-1.5" />
          <div className="mt-1.5 flex justify-between text-[11px] text-muted-foreground">
            <span>{collPct}% collected</span>
            <span>day {m.coll.dayOfMonth} of {m.coll.daysInMonth} ({expectedPct}%)</span>
          </div>
        </Kpi>
        <Kpi label="Overdue instalments" icon={AlertTriangle} tone="critical" href="/billing/recovery" value={pkrShort(m.overdueAmount)} sub={`${m.overdueCount} instalments past due date`}>
          <div className="flex h-1.5 overflow-hidden rounded-full bg-muted">
            {m.aging.map((b, i) => (
              <div key={b.bucket} style={{ width: `${(b.amount / m.overdueAmount) * 100}%`, background: ["#84b9f3", "#519ced", "#257de0", "#1757ac"][i] }} className="border-r-2 border-card last:border-r-0" />
            ))}
          </div>
          <div className="mt-1.5 text-[11px] text-muted-foreground">{pkrShort(m.aging[3].amount)} over 90 days</div>
        </Kpi>
        <Kpi label="Land acquired" icon={MapIcon} href="/land" value={<>{Math.round(m.land.acquired).toLocaleString("en-PK")} <span className="text-base font-medium text-muted-foreground">Kanal</span></>} sub={`${data.land.filter((l) => l.status === "acquired" || l.status === "mutation_done").length} parcels · ${Math.round(m.land.pipeline)} Kanal more in pipeline`} />
        <div className="grid grid-cols-2 gap-4">
          <Kpi label="Legal cases" icon={Gavel} href="/legal" value={m.cases.length} sub={`${m.hearingsWeek.length} hearings this week`} />
          <Kpi label="Complaints" icon={Wrench} href="/service" value={m.service.length} sub={`${data.serviceRequests.filter((s) => s.status === "new").length} new`} />
        </div>
      </div>

      {/* Plot inventory strip */}
      <Link href="/plots" className="mt-4 block rounded-xl border bg-card p-4 transition-colors hover:border-ring/40">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div className="flex items-baseline gap-3">
            <span className="text-xs font-medium text-muted-foreground">Plot inventory</span>
            <span className="text-lg font-semibold">{m.plots.total} plots</span>
            <span className="text-xs text-muted-foreground">{m.plots.sold} sold ({Math.round((m.plots.sold / m.plots.total) * 100)}%)</span>
          </div>
          <span className="flex items-center gap-1 text-xs font-medium text-primary">Open plot map <ArrowRight className="size-3.5" /></span>
        </div>
        <div className="mt-3 flex h-3 overflow-hidden rounded-md">
          {PLOT_STATUS_ORDER.map((s) => (
            <div key={s} style={{ width: `${(m.plots[s] / m.plots.total) * 100}%`, background: `var(--chart-${PLOT_STATUS[s].slot + 1})` }} className="border-r-2 border-card last:border-r-0" title={`${PLOT_STATUS[s].label}: ${m.plots[s]}`} />
          ))}
        </div>
        <div className="mt-2.5 grid grid-cols-2 gap-x-4 gap-y-1 text-xs sm:grid-cols-5">
          {PLOT_STATUS_ORDER.map((s) => (
            <div key={s} className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-[3px]" style={{ background: `var(--chart-${PLOT_STATUS[s].slot + 1})` }} />
              <span className="text-muted-foreground">{PLOT_STATUS[s].label}</span>
              <span className="tnum ml-auto font-semibold sm:ml-1">{m.plots[s]}</span>
            </div>
          ))}
        </div>
      </Link>

      {/* Collections + attention */}
      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <Panel className="xl:col-span-2" title="Monthly collections" description="Money received in the last 12 months, by source. December is month-to-date.">
          <CollectionsChart data={m.monthly} target={m.coll.target} />
        </Panel>
        <Panel className="flex flex-col xl:h-[388px]" title="Needs your attention" description={`For ${ROLE_LABEL[roleId]}`} bodyClassName="min-h-0 flex-1 overflow-y-auto py-1">
          {pending.length > 0 && (
            <>
              <div className="pt-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Pending approvals · {pending.length}</div>
              <ul className="divide-y">
                {pending.map((a) => <ApprovalRow key={a.id} a={a} onDecide={(x, d) => setDeciding({ a: x, d })} />)}
              </ul>
            </>
          )}
          {items.length > 0 && (
            <ul className={cn("divide-y", pending.length && "border-t")}>
              {items.map((i) => (
                <li key={i.key}>
                  <Link href={i.href} className="group flex items-start gap-3 py-3">
                    <span className={cn("mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg", i.tone === "critical" ? "bg-red-50 text-red-600 dark:bg-red-950/50 dark:text-red-300" : i.tone === "warning" ? "bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300" : "bg-secondary text-secondary-foreground")}>
                      <i.icon className="size-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[13px] font-medium group-hover:text-primary">{i.title}</span>
                      <span className="block truncate text-xs text-muted-foreground">{i.sub}</span>
                    </span>
                    <ArrowRight className="mt-1 size-3.5 text-muted-foreground/50 group-hover:text-primary" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {!pending.length && !items.length && <div className="py-10 text-center text-sm text-muted-foreground">Nothing waiting on you.</div>}
        </Panel>
      </div>

      {/* Three charts */}
      <div className="mt-4 grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
        <Panel title="Plot status by block" description="100 plots per block">
          <PlotsByBlockChart data={m.byBlock} />
        </Panel>
        <Panel title="Recovery aging" description={`${pkr(m.overdueAmount)} overdue, by days past due`}>
          <AgingChart data={m.aging} />
        </Panel>
        <Panel title="Land acquisition progress" description="Kanal at each stage">
          <LandStageChart data={m.land.byStage} />
        </Panel>
      </div>

      {/* Activity + defaulters */}
      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <Panel className="xl:col-span-2" title="Recent activity" description="Every change is recorded in the audit log" action={<Link href="/security/audit" className="text-xs font-medium text-primary hover:underline">Full audit log</Link>} bodyClassName="p-0">
          <ul className="divide-y">
            {data.audit.slice(0, 9).map((a) => (
              <li key={a.id} className="flex items-center gap-3 px-5 py-2.5 text-[13px]">
                <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-muted text-[10.5px] font-semibold text-muted-foreground">
                  {userName(data, a.userId).split(" ").map((p) => p[0]).slice(0, 2).join("")}
                </span>
                <span className="min-w-0 flex-1 truncate">
                  <span className="font-medium">{userName(data, a.userId)}</span>{" "}
                  <span className="text-muted-foreground">{a.action.toLowerCase()}</span> {a.summary}
                </span>
                <span className="shrink-0 text-xs text-muted-foreground">{fmtDateTime(a.at)}</span>
              </li>
            ))}
          </ul>
        </Panel>
        <Panel title="Largest overdue balances" action={<Link href="/billing/recovery" className="text-xs font-medium text-primary hover:underline">Recovery</Link>} bodyClassName="p-0">
          <ul className="divide-y">
            {m.defaulters.map((x) => (
              <li key={x.memberId}>
                <Link href={`/members/${x.memberId}`} className="flex items-center justify-between gap-3 px-5 py-2.5 hover:bg-muted/50">
                  <span className="min-w-0">
                    <span className="block truncate text-[13px] font-medium">{memberName(data, x.memberId)}</span>
                    <span className="text-xs text-muted-foreground">{x.count} instalments · oldest {x.oldest} days</span>
                  </span>
                  <span className="flex flex-col items-end gap-1">
                    <span className="tnum text-[13px] font-semibold">{pkr(x.amount)}</span>
                    {x.oldest > 90 && <StatusBadge tone="critical">90+ days</StatusBadge>}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </Panel>
      </div>

      <Dialog open={!!deciding} onOpenChange={(o) => !o && setDeciding(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{deciding?.d === "approved" ? `${currentStep(deciding.a)?.label === "Checker" ? "Check" : "Approve"} request` : "Reject request"}</DialogTitle>
            <DialogDescription>{deciding?.a.title}</DialogDescription>
          </DialogHeader>
          {deciding && (
            <div className="space-y-3">
              {deciding.a.amount ? <div className="text-sm">Amount: <span className="tnum font-semibold">{pkr(deciding.a.amount)}</span></div> : null}
              <StepTrail a={deciding.a} />
              {deciding.d === "approved" && currentStep(deciding.a)?.level === deciding.a.levels && (
                <p className="rounded-lg bg-secondary px-3 py-2 text-xs text-secondary-foreground">
                  This is the final approval. {deciding.a.type === "transfer" ? "Ownership will move to the new member and the transfer fee will be posted." : deciding.a.type === "possession" ? "The plot will be marked as possession given." : "The voucher will be posted to the ledger."}
                </p>
              )}
              <Textarea placeholder={deciding.d === "rejected" ? "Reason for rejection (required)" : "Comment (optional)"} value={comment} onChange={(e) => setComment(e.target.value)} />
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeciding(null)}>Cancel</Button>
            <Button variant={deciding?.d === "rejected" ? "destructive" : "default"} disabled={deciding?.d === "rejected" && !comment.trim()} onClick={confirm}>
              {deciding?.d === "rejected" ? "Reject" : "Confirm"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
