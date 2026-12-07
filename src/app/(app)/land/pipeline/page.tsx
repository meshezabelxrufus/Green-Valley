"use client";

import Link from "next/link";
import { toast } from "sonner";
import { ChevronRight } from "lucide-react";
import { useData, useStore } from "@/lib/store";
import { fmtArea, pkrShort, totalKanal } from "@/lib/format";
import { LAND_STATUS, LAND_STATUS_ORDER } from "@/lib/status";
import { advanceLand } from "@/lib/actions";
import type { LandParcel } from "@/lib/types";
import { PageHeader } from "@/components/common";
import { Button } from "@/components/ui/button";
import { LandTabs } from "../tabs";
import { LAND_NEXT_LABEL, landBlocker, landPaid } from "@/lib/land";

export default function PipelinePage() {
  const data = useData();
  const update = useStore((s) => s.update);
  const userId = useStore((s) => s.userId);
  const move = (l: LandParcel) => {
    update((d) => advanceLand(d, l.id, userId), { action: "Updated", entity: "land", entityId: l.id, summary: `${l.code} — ${LAND_NEXT_LABEL[l.status]}` });
    toast.success(`${l.code}: ${LAND_NEXT_LABEL[l.status]}`, { description: l.status === "negotiation" ? "Agreement JV posted and a payment schedule created." : undefined });
  };

  return (
    <>
      <PageHeader title="Land" description="Each parcel moves left to right: agreement, Fard check with the Patwari, legal clearance, payments, then mutation (Intiqal)." />
      <LandTabs />
      <div className="flex gap-3 overflow-x-auto pb-3">
        {LAND_STATUS_ORDER.map((s) => {
          const items = data.land.filter((l) => l.status === s);
          return (
            <div key={s} className="flex w-64 shrink-0 flex-col rounded-xl bg-muted/50 p-2">
              <div className="flex items-center justify-between px-1.5 pb-2 pt-1">
                <span className="text-[13px] font-semibold">{LAND_STATUS[s].label}</span>
                <span className="text-xs text-muted-foreground">{items.length} · {Math.round(items.reduce((a, l) => a + totalKanal(l.areaKanal, l.areaMarla), 0))} K</span>
              </div>
              <div className="flex max-h-[640px] flex-col gap-2 overflow-y-auto">
                {items.map((l) => {
                  const block = landBlocker(l);
                  return (
                    <div key={l.id} className="rounded-lg border bg-card p-3 text-[13px] shadow-xs">
                      <Link href={`/land/${l.id}`} className="block hover:text-primary">
                        <div className="flex justify-between"><span className="font-mono text-xs font-semibold">{l.code}</span><span className="text-xs text-muted-foreground">{fmtArea(l.areaKanal, l.areaMarla)}</span></div>
                        <div className="mt-1 font-medium">{l.mauza} · Khasra {l.khasraNo}</div>
                        <div className="truncate text-xs text-muted-foreground">{l.owners.map((o) => o.name).join(", ")}</div>
                        <div className="mt-1 text-xs text-muted-foreground">{pkrShort(l.totalPrice)}{l.agreement && ` · ${Math.round((landPaid(l) / l.totalPrice) * 100)}% paid`}</div>
                      </Link>
                      {s !== "acquired" && (
                        <Button size="xs" variant="outline" className="mt-2 w-full" disabled={!!block} onClick={() => move(l)} title={block ?? undefined}>
                          {block ?? LAND_NEXT_LABEL[l.status]} {!block && <ChevronRight />}
                        </Button>
                      )}
                    </div>
                  );
                })}
                {items.length === 0 && <div className="rounded-lg border border-dashed p-4 text-center text-xs text-muted-foreground">No parcels</div>}
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}
