"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Dices, Sparkles, Trophy } from "lucide-react";
import { useData, useStore } from "@/lib/store";
import { fmtDate } from "@/lib/format";
import { memberName, plotNo } from "@/lib/selectors";
import { runBallot } from "@/lib/actions";
import { PageHeader, Panel, StatusBadge } from "@/components/common";
import { ConfirmDialog } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { PlotTabs } from "../tabs";

export default function BallotPage() {
  const data = useData();
  const update = useStore((s) => s.update);
  const userId = useStore((s) => s.userId);
  const [activeId, setActiveId] = useState(data.ballots.find((b) => b.status === "scheduled")?.id ?? data.ballots[0]?.id);
  const [confirm, setConfirm] = useState(false);
  const [revealed, setRevealed] = useState<number>(Infinity);
  const [rolling, setRolling] = useState("");
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const bt = data.ballots.find((b) => b.id === activeId)!;
  const pool = data.plots.filter((p) => p.block === bt.block && p.size === bt.size);
  const available = pool.filter((p) => p.status === "available");

  useEffect(() => () => { if (timer.current) clearInterval(timer.current); }, []);

  const start = () => {
    const numbers = available.map((p) => p.plotNo);
    update((d) => { runBallot(d, bt.id, userId); }, { action: "Approved", entity: "plot", entityId: bt.id, summary: `${bt.name} held — ${bt.memberIds.length} files balloted` });
    setRevealed(0);
    let k = 0, ticks = 0;
    timer.current = setInterval(() => {
      setRolling(numbers[Math.floor(Math.random() * numbers.length)] ?? "");
      ticks++;
      if (ticks >= 7) {
        ticks = 0;
        k++;
        setRevealed(k);
        if (k >= bt.memberIds.length) {
          clearInterval(timer.current!);
          toast.success("Ballot complete", { description: `${bt.memberIds.length} plots allotted. Bookings and schedules created.` });
        }
      }
    }, 70);
  };

  return (
    <>
      <PageHeader title="Plots & Sales" description="Computerised balloting assigns plot numbers to members holding files." />
      <PlotTabs />
      <div className="grid gap-4 lg:grid-cols-[280px_1fr]">
        <div className="space-y-2">
          {data.ballots.map((b) => (
            <button key={b.id} onClick={() => { setActiveId(b.id); setRevealed(Infinity); }} className={cn("w-full rounded-xl border bg-card p-3 text-left", activeId === b.id ? "border-primary ring-2 ring-primary/20" : "hover:border-ring/40")}>
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold">{b.name}</span>
                <StatusBadge tone={b.status === "completed" ? "good" : "warning"}>{b.status === "completed" ? "Held" : "Scheduled"}</StatusBadge>
              </div>
              <div className="mt-1 text-xs text-muted-foreground">{b.memberIds.length} files · {fmtDate(b.heldOn ?? b.scheduledFor)}</div>
            </button>
          ))}
        </div>

        <Panel
          title={bt.name}
          description={bt.status === "scheduled" ? `Scheduled for ${fmtDate(bt.scheduledFor)} · ${available.length} available ${bt.size} plots in Block ${bt.block} for ${bt.memberIds.length} files` : `Held on ${fmtDate(bt.heldOn)}`}
          action={bt.status === "scheduled" && <Button onClick={() => setConfirm(true)} disabled={available.length < bt.memberIds.length}><Dices /> Run ballot now</Button>}
          bodyClassName="p-0"
        >
          {revealed < bt.memberIds.length && (
            <div className="flex items-center justify-center gap-4 border-b bg-secondary/60 py-6">
              <Sparkles className="size-6 text-primary" />
              <div className="text-center">
                <div className="text-xs uppercase tracking-widest text-muted-foreground">Drawing for {memberName(data, bt.memberIds[revealed])}</div>
                <div className="tnum mt-1 font-mono text-4xl font-bold text-primary">{rolling || "—"}</div>
              </div>
              <Sparkles className="size-6 text-primary" />
            </div>
          )}
          <table className="w-full text-[13px]">
            <thead className="bg-muted/40 text-xs text-muted-foreground">
              <tr><th className="px-5 py-2 text-left font-medium">#</th><th className="px-3 py-2 text-left font-medium">Member</th><th className="px-3 py-2 text-left font-medium">Membership</th><th className="px-5 py-2 text-left font-medium">Plot allotted</th></tr>
            </thead>
            <tbody className="divide-y">
              {bt.memberIds.map((mid, i) => {
                const pid = bt.results[mid];
                const shown = pid && i < revealed;
                return (
                  <tr key={mid} className={cn(i === revealed - 1 && "animate-in fade-in bg-emerald-50/60 dark:bg-emerald-950/30")}>
                    <td className="px-5 py-2 text-muted-foreground">{i + 1}</td>
                    <td className="px-3 py-2"><Link className="font-medium text-primary hover:underline" href={`/members/${mid}`}>{memberName(data, mid)}</Link></td>
                    <td className="px-3 py-2 text-muted-foreground">{data.members.find((m) => m.id === mid)?.membershipNo}</td>
                    <td className="px-5 py-2">
                      {shown ? <Link href={`/plots/${pid}`} className="inline-flex items-center gap-1.5 font-semibold text-primary hover:underline"><Trophy className="size-3.5" />{plotNo(data, pid)}</Link> : <span className="text-muted-foreground">{bt.status === "scheduled" ? "Awaiting ballot" : "…"}</span>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Panel>
      </div>
      <ConfirmDialog
        open={confirm} onOpenChange={setConfirm} title={`Run ${bt.name}?`}
        body={`${bt.memberIds.length} members will each get a random ${bt.size} plot in Block ${bt.block}. Bookings and instalment schedules are created and each member's Rs 1,00,000 file deposit is applied to their down payment. This cannot be undone.`}
        confirmLabel="Run ballot" onConfirm={start}
      />
    </>
  );
}
