"use client";

import Link from "next/link";
import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useData } from "@/lib/store";
import { DEMO_TODAY } from "@/lib/config";
import { addMonths, fmtMonth } from "@/lib/format";
import { PageHeader, Panel } from "@/components/common";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { LegalTabs } from "../tabs";

export default function CalendarPage() {
  const data = useData();
  const [month, setMonth] = useState(DEMO_TODAY.slice(0, 7));
  const first = new Date(month + "-01T00:00:00Z");
  const startDow = (first.getUTCDay() + 6) % 7; // Monday first
  const days = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  const events: Record<string, { id: string; title: string; past: boolean }[]> = {};
  for (const c of data.cases) {
    if (c.nextHearing?.startsWith(month)) (events[c.nextHearing] ??= []).push({ id: c.id, title: c.title, past: false });
    for (const h of c.hearings) if (h.date.startsWith(month)) (events[h.date] ??= []).push({ id: c.id, title: c.title, past: true });
  }
  const cells = [...Array(startDow).fill(null), ...Array.from({ length: days }, (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`)];

  return (
    <>
      <PageHeader title="Legal" description="Past hearings in grey, upcoming in green. Click a hearing to open the case." />
      <LegalTabs />
      <Panel title={fmtMonth(month)} action={<div className="flex gap-1"><Button size="icon-sm" variant="outline" aria-label="Previous month" onClick={() => setMonth(addMonths(month + "-01", -1).slice(0, 7))}><ChevronLeft /></Button><Button size="sm" variant="outline" onClick={() => setMonth(DEMO_TODAY.slice(0, 7))}>Today</Button><Button size="icon-sm" variant="outline" aria-label="Next month" onClick={() => setMonth(addMonths(month + "-01", 1).slice(0, 7))}><ChevronRight /></Button></div>} bodyClassName="p-0">
        <div className="grid grid-cols-7 border-b text-center text-xs text-muted-foreground">{["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => <div key={d} className="py-2">{d}</div>)}</div>
        <div className="grid grid-cols-7">
          {cells.map((d, i) => (
            <div key={i} className={cn("min-h-28 border-b border-r p-1.5 text-xs", !d && "bg-muted/30", d === DEMO_TODAY && "bg-primary/5")}>
              {d && <>
                <div className={cn("mb-1 font-medium", d === DEMO_TODAY && "inline-flex size-5 items-center justify-center rounded-full bg-primary text-primary-foreground")}>{Number(d.slice(8))}</div>
                <div className="space-y-1">
                  {(events[d] ?? []).map((e, k) => <Link key={k} href={`/legal/${e.id}`} className={cn("block truncate rounded px-1.5 py-0.5", e.past ? "bg-muted text-muted-foreground" : "bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200")} title={e.title}>{e.title}</Link>)}
                </div>
              </>}
            </div>
          ))}
        </div>
      </Panel>
    </>
  );
}
