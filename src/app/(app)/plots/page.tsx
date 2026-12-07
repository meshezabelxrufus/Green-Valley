"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowRight, CornerDownRight, Plus, Trees, TreePine } from "lucide-react";
import { useData } from "@/lib/store";
import { pkr } from "@/lib/format";
import { PLOT_STATUS, PLOT_STATUS_ORDER } from "@/lib/status";
import { bookingSummary, memberName } from "@/lib/selectors";
import type { BlockId, Plot, PlotStatus } from "@/lib/types";
import { PageHeader, PlotStatusBadge } from "@/components/common";
import { useUrlParam } from "@/components/data-table";
import { KeyValues } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { PlotTabs } from "./tabs";

const BLOCKS: BlockId[] = ["A", "B", "C", "D", "E", "F"];
const FEATURE_LABEL = { corner: "Corner", park_facing: "Park facing", main_boulevard: "Main boulevard" } as const;

export default function PlotMapPage() {
  const data = useData();
  const statusParam = useUrlParam("status") as PlotStatus | null;
  const [block, setBlock] = useState<BlockId>("A");
  const [highlight, setHighlight] = useState<PlotStatus | "">("");
  const [selected, setSelected] = useState<string | null>(null);
  const hl = highlight || statusParam || "";

  const plots = useMemo(() => data.plots.filter((p) => p.block === block), [data.plots, block]);
  const rows = useMemo(() => {
    const out: Plot[][] = [];
    plots.forEach((p) => (out[p.row] ??= []).push(p));
    return out;
  }, [plots]);
  const counts = (b: BlockId) => {
    const c: Record<string, number> = {};
    data.plots.filter((p) => p.block === b).forEach((p) => (c[p.status] = (c[p.status] ?? 0) + 1));
    return c;
  };
  const sel = data.plots.find((p) => p.id === selected) ?? null;
  const blk = data.blocks.find((b) => b.id === block)!;
  const sizes = [...new Set(plots.map((p) => p.size))].join(" · ");

  return (
    <>
      <PageHeader
        title="Plots & Sales"
        description="Click a plot to see its owner, payments and actions."
        actions={<Button render={<Link href="/plots/book" />} nativeButton={false}><Plus /> New booking</Button>}
      />
      <PlotTabs />

      <div className="mb-4 grid grid-cols-3 gap-2 sm:grid-cols-6">
        {BLOCKS.map((b) => {
          const c = counts(b);
          const avail = c.available ?? 0;
          return (
            <button
              key={b}
              onClick={() => { setBlock(b); setSelected(null); }}
              className={cn("rounded-xl border bg-card px-3 py-2.5 text-left transition-colors", block === b ? "border-primary ring-2 ring-primary/20" : "hover:border-ring/40")}
            >
              <div className="text-sm font-semibold">Block {b}</div>
              <div className="text-xs text-muted-foreground">{avail} available</div>
              <div className="mt-2 flex h-1.5 overflow-hidden rounded-full">
                {PLOT_STATUS_ORDER.map((s) => <div key={s} style={{ width: `${c[s] ?? 0}%`, background: `var(--chart-${PLOT_STATUS[s].slot + 1})` }} />)}
              </div>
            </button>
          );
        })}
      </div>

      <div className="grid gap-4 xl:grid-cols-[1fr_340px]">
        <div className="rounded-xl border bg-card p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="font-semibold">{blk.name} <span className="font-normal text-muted-foreground">· {sizes}</span></div>
              <div className="text-xs text-muted-foreground">{blk.possessionOpen ? "Possession open" : "Possession not yet open"} · {blk.roads} roads</div>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              {PLOT_STATUS_ORDER.map((s) => (
                <button
                  key={s}
                  onClick={() => setHighlight(hl === s ? "" : s)}
                  className={cn("flex items-center gap-1.5 rounded-full border px-2 py-1 transition-colors", hl === s ? "border-foreground/40 bg-muted font-medium" : "hover:bg-muted")}
                >
                  <span className="size-2.5 rounded-[3px]" style={{ background: `var(--chart-${PLOT_STATUS[s].slot + 1})` }} />
                  {PLOT_STATUS[s].label}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <div className="min-w-[620px]">
              <div className="mb-1.5 rounded-md bg-muted py-1 text-center text-[10.5px] font-medium uppercase tracking-[0.2em] text-muted-foreground">Main Boulevard</div>
              {rows.map((row, ri) => (
                <div key={ri}>
                  {ri > 0 && ri % 2 === 0 && (
                    <div className="my-1.5 flex items-center gap-2 text-[10px] uppercase tracking-[0.18em] text-muted-foreground/70">
                      <div className="h-px flex-1 border-t border-dashed" /> Street {ri / 2 + 1} <div className="h-px flex-1 border-t border-dashed" />
                    </div>
                  )}
                  {ri === 5 && (
                    <div className="my-1.5 flex items-center justify-center gap-2 rounded-md bg-emerald-50 py-1 text-[10.5px] font-medium text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
                      <Trees className="size-3.5" /> Community park <TreePine className="size-3.5" />
                    </div>
                  )}
                  <div className="mb-1 grid grid-cols-10 gap-1">
                    {row.map((p) => {
                      const dim = hl && p.status !== hl;
                      return (
                        <button
                          key={p.id}
                          onClick={() => setSelected(p.id)}
                          title={`${p.plotNo} · ${PLOT_STATUS[p.status].label}${p.memberId ? " · " + memberName(data, p.memberId) : ""}`}
                          className={cn(
                            "relative flex h-11 items-center justify-center rounded-md text-[11px] font-semibold text-white transition-all hover:scale-[1.06] hover:shadow-md",
                            selected === p.id && "ring-2 ring-foreground ring-offset-2 ring-offset-card",
                            dim && "opacity-20",
                          )}
                          style={{ background: `var(--chart-${PLOT_STATUS[p.status].slot + 1})`, color: p.status === "allotted" ? "#0b0b0b" : undefined }}
                        >
                          {p.plotNo.split("-")[1]}
                          {p.features.includes("corner") && <CornerDownRight className="absolute right-0.5 top-0.5 size-2.5 opacity-80" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
          <p className="mt-2 text-[11px] text-muted-foreground"><CornerDownRight className="mr-1 inline size-3" />marks corner plots. Plots on the first row face the main boulevard.</p>
        </div>

        <aside className="rounded-xl border bg-card p-4 xl:sticky xl:top-20 xl:self-start">
          {!sel ? (
            <div className="py-12 text-center text-sm text-muted-foreground">Select a plot on the map</div>
          ) : (
            <SelectedPlot plot={sel} />
          )}
        </aside>
      </div>
    </>
  );
}

function SelectedPlot({ plot }: { plot: Plot }) {
  const data = useData();
  const b = data.bookings.find((x) => x.id === plot.bookingId);
  const sum = b ? bookingSummary(b) : null;
  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between">
        <div>
          <div className="text-xl font-semibold">Plot {plot.plotNo}</div>
          <div className="text-xs text-muted-foreground">{plot.street} · Block {plot.block}</div>
        </div>
        <PlotStatusBadge status={plot.status} />
      </div>
      <KeyValues cols={2} items={[
        ["Size", plot.size],
        ["Type", plot.type === "commercial" ? "Commercial" : "Residential"],
        ["Price", pkr(plot.price)],
        ["Features", plot.features.map((f) => FEATURE_LABEL[f]).join(", ") || "Standard"],
      ]} />
      {plot.memberId && (
        <div className="rounded-lg bg-muted/60 p-3">
          <div className="text-xs text-muted-foreground">{plot.status === "reserved" ? "Reserved for" : "Owner"}</div>
          <Link href={`/members/${plot.memberId}`} className="font-medium text-primary hover:underline">{memberName(data, plot.memberId)}</Link>
          {sum && (
            <div className="mt-2 space-y-1 text-xs">
              <div className="flex justify-between"><span className="text-muted-foreground">Paid</span><span className="tnum font-medium">{pkr(sum.paid)} ({sum.pctPaid}%)</span></div>
              <div className="h-1.5 overflow-hidden rounded-full bg-background"><div className="h-full bg-primary" style={{ width: `${sum.pctPaid}%` }} /></div>
              {sum.overdue > 0 && <div className="flex justify-between text-red-700 dark:text-red-300"><span>Overdue</span><span className="tnum font-medium">{pkr(sum.overdue)}</span></div>}
            </div>
          )}
        </div>
      )}
      <div className="flex flex-col gap-2">
        <Button render={<Link href={`/plots/${plot.id}`} />} nativeButton={false} variant="outline">Open plot file <ArrowRight /></Button>
        {(plot.status === "available" || plot.status === "reserved") && (
          <Button render={<Link href={`/plots/book?plot=${plot.id}`} />} nativeButton={false}><Plus /> Book this plot</Button>
        )}
      </div>
    </div>
  );
}
