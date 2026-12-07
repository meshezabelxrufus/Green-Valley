"use client";

import { Printer } from "lucide-react";
import { cn } from "@/lib/utils";
import { SOCIETY, DEMO_TODAY } from "@/lib/config";
import { fmtDate, fmtDateTime } from "@/lib/format";
import { LogoMark } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";

export function Field({ label, error, hint, children, className }: { label: string; error?: string; hint?: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={cn("block space-y-1.5", className)}>
      <span className="text-xs font-medium text-foreground/80">{label}</span>
      {children}
      {error ? <span className="block text-xs text-destructive">{error}</span> : hint ? <span className="block text-xs text-muted-foreground">{hint}</span> : null}
    </label>
  );
}

export const inputCls =
  "h-9 w-full rounded-lg border border-input bg-background px-3 text-sm outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive";

export function TextInput(props: React.InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }) {
  const { invalid, className, ...rest } = props;
  return <input aria-invalid={invalid || undefined} className={cn(inputCls, className)} {...rest} />;
}

export function Select({ value, onChange, children, className, invalid }: { value: string; onChange: (v: string) => void; children: React.ReactNode; className?: string; invalid?: boolean }) {
  return (
    <select aria-invalid={invalid || undefined} value={value} onChange={(e) => onChange(e.target.value)} className={cn(inputCls, "px-2", className)}>
      {children}
    </select>
  );
}

export function KeyValues({ items, cols = 3 }: { items: [string, React.ReactNode][]; cols?: 2 | 3 | 4 }) {
  return (
    <dl className={cn("grid gap-x-6 gap-y-4", cols === 2 ? "sm:grid-cols-2" : cols === 3 ? "sm:grid-cols-2 lg:grid-cols-3" : "sm:grid-cols-2 lg:grid-cols-4")}>
      {items.map(([k, v]) => (
        <div key={k} className="min-w-0">
          <dt className="text-xs text-muted-foreground">{k}</dt>
          <dd className="mt-0.5 truncate text-sm font-medium">{v ?? "—"}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Timeline({ items }: { items: { at: string; title: React.ReactNode; body?: React.ReactNode; tone?: "brand" | "muted" }[] }) {
  return (
    <ol className="relative space-y-4 border-l pl-5">
      {items.map((i, k) => (
        <li key={k} className="relative">
          <span className={cn("absolute -left-[25px] top-1 size-2.5 rounded-full ring-4 ring-card", i.tone === "muted" ? "bg-muted-foreground/40" : "bg-primary")} />
          <div className="text-[13px] font-medium">{i.title}</div>
          {i.body && <div className="text-xs text-muted-foreground">{i.body}</div>}
          <div className="text-[11px] text-muted-foreground/80">{/^\d{4}-\d{2}-\d{2}/.test(i.at) ? fmtDateTime(i.at) : i.at}</div>
        </li>
      ))}
    </ol>
  );
}

export function MiniStat({ label, value, sub, tone }: { label: string; value: React.ReactNode; sub?: React.ReactNode; tone?: "critical" | "good" }) {
  return (
    <div className="rounded-xl border bg-card px-4 py-3">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className={cn("mt-1 text-xl font-semibold tracking-tight", tone === "critical" && "text-red-600 dark:text-red-400", tone === "good" && "text-[var(--good-ink)]")}>{value}</div>
      {sub && <div className="mt-0.5 text-xs text-muted-foreground">{sub}</div>}
    </div>
  );
}

/** Letterhead used on every printable document. */
export function Letterhead({ title, refNo, date = DEMO_TODAY }: { title: string; refNo?: string; date?: string }) {
  return (
    <div className="mb-6">
      <div className="flex items-start justify-between gap-6 border-b-2 border-[#1f5c45] pb-4">
        <div className="flex items-center gap-3">
          <LogoMark className="size-11 text-[#1f5c45]" />
          <div>
            <div className="text-lg font-bold text-[#1f5c45]">{SOCIETY.name}</div>
            <div className="text-[11px] text-neutral-600">{SOCIETY.approvalAuthority}</div>
          </div>
        </div>
        <div className="text-right text-[11px] leading-relaxed text-neutral-600">
          {SOCIETY.address}
          <br />
          {SOCIETY.phone} · {SOCIETY.email}
          <br />
          NTN {SOCIETY.ntn}
        </div>
      </div>
      <div className="mt-4 flex items-end justify-between">
        <h1 className="text-xl font-bold uppercase tracking-wide text-neutral-900">{title}</h1>
        <div className="text-right text-xs text-neutral-700">
          {refNo && <div>Ref: <b>{refNo}</b></div>}
          <div>Date: {fmtDate(date)}</div>
        </div>
      </div>
    </div>
  );
}

export function Signatures({ labels }: { labels: string[] }) {
  return (
    <div className="mt-14 grid gap-8" style={{ gridTemplateColumns: `repeat(${labels.length}, minmax(0, 1fr))` }}>
      {labels.map((l) => (
        <div key={l} className="border-t border-neutral-500 pt-1.5 text-center text-xs text-neutral-700">{l}</div>
      ))}
    </div>
  );
}

/** A dialog showing an A4-style printable document with a Print button. */
export function PrintDialog({ open, onOpenChange, title, children }: { open: boolean; onOpenChange: (o: boolean) => void; title: string; children: React.ReactNode }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto bg-muted p-0 sm:max-w-[860px]" showCloseButton>
        <DialogTitle className="sr-only">{title}</DialogTitle>
        <div className="no-print sticky top-0 z-10 flex items-center justify-between border-b bg-background/95 px-4 py-2 backdrop-blur">
          <span className="text-sm font-medium">{title}</span>
          <Button size="sm" onClick={() => window.print()} className="mr-8"><Printer /> Print</Button>
        </div>
        <div className="p-6">
          <div className="print-area mx-auto bg-white p-10 text-[13px] text-neutral-900 shadow-sm" style={{ maxWidth: 794 }}>
            {children}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** Simple printable table for documents. */
export function PrintTable({ head, rows, foot }: { head: string[]; rows: React.ReactNode[][]; foot?: React.ReactNode[] }) {
  return (
    <table className="w-full border-collapse text-xs">
      <thead>
        <tr className="bg-neutral-100">
          {head.map((h, i) => <th key={i} className={cn("border border-neutral-300 px-2 py-1.5 text-left font-semibold", i > 0 && /amount|debit|credit|balance|paid|due|rs/i.test(h) && "text-right")}>{h}</th>)}
        </tr>
      </thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={i}>
            {r.map((c, j) => <td key={j} className={cn("border border-neutral-300 px-2 py-1", typeof c === "string" && /^-?Rs /.test(c) && "tnum text-right")}>{c}</td>)}
          </tr>
        ))}
      </tbody>
      {foot && (
        <tfoot>
          <tr className="bg-neutral-100 font-semibold">
            {foot.map((c, j) => <td key={j} className={cn("border border-neutral-300 px-2 py-1.5", typeof c === "string" && /^-?Rs /.test(c) && "tnum text-right")}>{c}</td>)}
          </tr>
        </tfoot>
      )}
    </table>
  );
}

/** Fake barcode for challans (deterministic stripes from a string). */
export function Barcode({ value }: { value: string }) {
  const bars: number[] = [];
  for (let i = 0; i < value.length; i++) {
    const c = value.charCodeAt(i);
    bars.push((c % 3) + 1, ((c >> 2) % 2) + 1, (c % 4) + 1, 1);
  }
  let x = 0;
  return (
    <div className="inline-flex flex-col items-center">
      <svg height="40" width={bars.reduce((s, b) => s + b, 0) * 1.4} aria-hidden>
        {bars.map((w, i) => {
          const r = i % 2 === 0 ? <rect key={i} x={x} y={0} width={w * 1.4} height={40} fill="#111" /> : null;
          x += w * 1.4;
          return r;
        })}
      </svg>
      <span className="mt-0.5 font-mono text-[10px] tracking-widest">{value}</span>
    </div>
  );
}
