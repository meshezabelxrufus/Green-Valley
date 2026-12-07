"use client";

import {
  Bar, BarChart, CartesianGrid, Cell, LabelList, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import { fmtMonth, pkr, pkrShort } from "@/lib/format";
import { LAND_STATUS, ORDINAL_BLUE, PLOT_STATUS, PLOT_STATUS_ORDER } from "@/lib/status";
import type { LandStatus } from "@/lib/types";

const AXIS = { stroke: "var(--viz-axis)", tick: { fill: "var(--viz-ink-2)", fontSize: 11 }, tickLine: false };
const series = (slot: number) => `var(--chart-${slot + 1})`;

export function Legend({ items }: { items: { label: string; color: string; dashed?: boolean }[] }) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
      {items.map((i) => (
        <span key={i.label} className="flex items-center gap-1.5">
          {i.dashed ? (
            <span className="h-0 w-4 border-t-2 border-dashed" style={{ borderColor: i.color }} />
          ) : (
            <span className="size-2.5 rounded-[3px]" style={{ background: i.color }} />
          )}
          {i.label}
        </span>
      ))}
    </div>
  );
}

type TipRow = { name: string; value: string; color?: string };
function TipBox({ title, rows, footer }: { title: string; rows: TipRow[]; footer?: TipRow }) {
  return (
    <div className="min-w-44 rounded-lg border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-lg">
      <div className="mb-1.5 font-semibold">{title}</div>
      <div className="space-y-1">
        {rows.map((r) => (
          <div key={r.name} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-muted-foreground">
              {r.color && <span className="size-2 rounded-[2px]" style={{ background: r.color }} />}
              {r.name}
            </span>
            <span className="tnum font-medium">{r.value}</span>
          </div>
        ))}
      </div>
      {footer && (
        <div className="mt-1.5 flex justify-between border-t pt-1.5 font-semibold">
          <span>{footer.name}</span>
          <span className="tnum">{footer.value}</span>
        </div>
      )}
    </div>
  );
}


/** Bar value label drawn as plain SVG text (Recharts' default wraps to the bar width). */
type LabelProps = { x?: number | string; y?: number | string; width?: number | string; height?: number | string; value?: unknown };
const topLabel = (fmt: (v: number) => string) =>
  function TopLabel(p: LabelProps) {
    const x = Number(p.x) + Number(p.width) / 2;
    return (
      <text x={x} y={Number(p.y) - 6} textAnchor="middle" fontSize={11} fontWeight={500} fill="var(--viz-ink)">
        {fmt(Number(p.value))}
      </text>
    );
  };
const rightLabel = (fmt: (v: number) => string) =>
  function RightLabel(p: LabelProps) {
    return (
      <text x={Number(p.x) + Number(p.width) + 6} y={Number(p.y) + Number(p.height) / 2} dominantBaseline="central" fontSize={11} fill="var(--viz-ink-2)">
        {fmt(Number(p.value))}
      </text>
    );
  };

// ───────── Monthly collections: stacked bars + target line ─────────

const COLLECTION_SERIES = [
  { key: "installments", label: "Plot instalments", slot: 0 },
  { key: "bills", label: "Maintenance & utility bills", slot: 1 },
  { key: "other", label: "Fees & deposits", slot: 2 },
] as const;

export function CollectionsChart({ data, target }: { data: { month: string; installments: number; bills: number; other: number; total: number }[]; target: number }) {
  return (
    <div className="space-y-3">
      <Legend items={[...COLLECTION_SERIES.map((s) => ({ label: s.label, color: series(s.slot) })), { label: "Monthly target", color: "var(--viz-ink-2)", dashed: true }]} />
      <div className="h-64">
        <ResponsiveContainer>
          <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} barCategoryGap="22%">
            <CartesianGrid vertical={false} stroke="var(--viz-grid)" />
            <XAxis dataKey="month" {...AXIS} tickFormatter={(m: string) => fmtMonth(m).slice(0, 3)} />
            <YAxis {...AXIS} axisLine={false} width={64} tickFormatter={(v: number) => pkrShort(v).replace("Rs ", "")} />
            <Tooltip
              cursor={{ fill: "var(--muted)", opacity: 0.6 }}
              content={({ active, payload, label }) =>
                active && payload?.length ? (
                  <TipBox
                    title={fmtMonth(String(label))}
                    rows={COLLECTION_SERIES.map((s) => ({ name: s.label, value: pkr(Number(payload[0].payload[s.key])), color: series(s.slot) }))}
                    footer={{ name: "Total", value: pkr(Number(payload[0].payload.total)) }}
                  />
                ) : null
              }
            />
            <ReferenceLine y={target} stroke="var(--viz-ink-2)" strokeDasharray="5 4" strokeWidth={1.5} />
            {COLLECTION_SERIES.map((s, i) => (
              <Bar
                key={s.key}
                dataKey={s.key}
                stackId="a"
                fill={series(s.slot)}
                stroke="var(--viz-surface)"
                strokeWidth={1}
                radius={i === COLLECTION_SERIES.length - 1 ? [4, 4, 0, 0] : 0}
                maxBarSize={34}
              />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

// ───────── Plot status by block: horizontal 100% stacks ─────────

export function PlotsByBlockChart({ data }: { data: ({ block: string } & Record<string, number | string>)[] }) {
  return (
    <div className="space-y-3">
      <Legend items={PLOT_STATUS_ORDER.map((s) => ({ label: PLOT_STATUS[s].label, color: series(PLOT_STATUS[s].slot) }))} />
      <div className="h-64">
        <ResponsiveContainer>
          <BarChart data={data} layout="vertical" margin={{ top: 4, right: 8, left: 0, bottom: 0 }} barCategoryGap="28%">
            <CartesianGrid horizontal={false} stroke="var(--viz-grid)" />
            <XAxis type="number" {...AXIS} domain={[0, 100]} />
            <YAxis type="category" dataKey="block" {...AXIS} axisLine={false} width={60} />
            <Tooltip
              cursor={{ fill: "var(--muted)", opacity: 0.6 }}
              content={({ active, payload, label }) =>
                active && payload?.length ? (
                  <TipBox
                    title={String(label)}
                    rows={PLOT_STATUS_ORDER.map((s) => ({ name: PLOT_STATUS[s].label, value: `${payload[0].payload[s]} plots`, color: series(PLOT_STATUS[s].slot) }))}
                  />
                ) : null
              }
            />
            {PLOT_STATUS_ORDER.map((s, i) => (
              <Bar key={s} dataKey={s} stackId="a" fill={series(PLOT_STATUS[s].slot)} stroke="var(--viz-surface)" strokeWidth={1} radius={i === PLOT_STATUS_ORDER.length - 1 ? [0, 4, 4, 0] : 0} />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

// ───────── Recovery aging: ordinal ramp, direct labels ─────────

export function AgingChart({ data }: { data: { bucket: string; amount: number; count: number }[] }) {
  const ramp = [ORDINAL_BLUE[0], ORDINAL_BLUE[2], ORDINAL_BLUE[4], ORDINAL_BLUE[7]];
  return (
    <div className="h-56">
      <ResponsiveContainer>
        <BarChart data={data} margin={{ top: 22, right: 8, left: 0, bottom: 0 }} barCategoryGap="30%">
          <CartesianGrid vertical={false} stroke="var(--viz-grid)" />
          <XAxis dataKey="bucket" {...AXIS} interval={0} />
          <YAxis {...AXIS} axisLine={false} width={64} tickFormatter={(v: number) => pkrShort(v).replace("Rs ", "")} />
          <Tooltip
            cursor={{ fill: "var(--muted)", opacity: 0.6 }}
            content={({ active, payload }) =>
              active && payload?.length ? (
                <TipBox
                  title={`Overdue ${payload[0].payload.bucket}`}
                  rows={[{ name: "Amount", value: pkr(Number(payload[0].payload.amount)) }, { name: "Instalments", value: String(payload[0].payload.count) }]}
                />
              ) : null
            }
          />
          <Bar dataKey="amount" radius={[4, 4, 0, 0]} maxBarSize={56}>
            {data.map((_, i) => <Cell key={i} fill={ramp[i]} />)}
            <LabelList dataKey="amount" content={topLabel(pkrShort)} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

// ───────── Land by acquisition stage ─────────

export function LandStageChart({ data }: { data: { status: LandStatus; parcels: number; kanal: number }[] }) {
  const rows = data.map((d) => ({ ...d, label: LAND_STATUS[d.status].label, kanal: Math.round(d.kanal) }));
  return (
    <div className="h-64">
      <ResponsiveContainer>
        <BarChart data={rows} layout="vertical" margin={{ top: 0, right: 56, left: 0, bottom: 0 }} barCategoryGap="22%">
          <XAxis type="number" hide />
          <YAxis type="category" dataKey="label" {...AXIS} axisLine={false} width={128} interval={0} />
          <Tooltip
            cursor={{ fill: "var(--muted)", opacity: 0.6 }}
            content={({ active, payload }) =>
              active && payload?.length ? (
                <TipBox title={String(payload[0].payload.label)} rows={[{ name: "Area", value: `${payload[0].payload.kanal} Kanal` }, { name: "Parcels", value: String(payload[0].payload.parcels) }]} />
              ) : null
            }
          />
          <Bar dataKey="kanal" radius={[0, 4, 4, 0]} maxBarSize={18}>
            {rows.map((_, i) => <Cell key={i} fill={ORDINAL_BLUE[Math.min(i + 1, ORDINAL_BLUE.length - 1)]} />)}
            <LabelList dataKey="kanal" content={rightLabel((v) => `${v} K`)} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
