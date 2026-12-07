"use client";

import Link from "next/link";
import { useState } from "react";
import { useData } from "@/lib/store";
import { fmtArea, pkr } from "@/lib/format";
import { LAND_STATUS, LAND_STATUS_ORDER, ORDINAL_BLUE } from "@/lib/status";
import { PageHeader, Panel, StatusBadge } from "@/components/common";
import { Legend } from "@/components/charts";
import { KeyValues } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { LandMap, LandTabs } from "../tabs";

export default function LandMapPage() {
  const data = useData();
  const [sel, setSel] = useState<string>();
  const [stage, setStage] = useState<string>("");
  const parcels = data.land.filter((l) => !stage || l.status === stage);
  const p = data.land.find((l) => l.id === sel);

  return (
    <>
      <PageHeader title="Land" description="Parcels on the map, shaded by acquisition stage. Click a parcel for details." />
      <LandTabs />
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <button onClick={() => setStage("")} className={`rounded-full border px-3 py-1 text-xs ${!stage ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted"}`}>All stages</button>
        {LAND_STATUS_ORDER.map((s) => <button key={s} onClick={() => setStage(s)} className={`rounded-full border px-3 py-1 text-xs ${stage === s ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted"}`}>{LAND_STATUS[s].label} ({data.land.filter((l) => l.status === s).length})</button>)}
      </div>
      <div className="grid gap-4 xl:grid-cols-[1fr_340px]">
        <div className="space-y-2">
          <LandMap parcels={parcels} selectedId={sel} onSelect={setSel} height={560} />
          <Legend items={LAND_STATUS_ORDER.map((s, i) => ({ label: LAND_STATUS[s].label, color: ORDINAL_BLUE[Math.min(i + 1, ORDINAL_BLUE.length - 1)] }))} />
        </div>
        <Panel title={p ? `${p.code} · Khasra ${p.khasraNo}` : "No parcel selected"} description={p ? p.mauza : "Click a parcel on the map."} action={p && <StatusBadge tone={LAND_STATUS[p.status].tone}>{LAND_STATUS[p.status].label}</StatusBadge>}>
          {p ? (
            <div className="space-y-4">
              <KeyValues cols={2} items={[["Area", fmtArea(p.areaKanal, p.areaMarla)], ["Price", pkr(p.totalPrice)], ["Khewat", p.khewatNo], ["Khatoni", p.khatoniNo], ["Access", p.survey.access], ["Soil", p.survey.soilType]]} />
              <div><div className="mb-1 text-xs text-muted-foreground">Owners</div><ul className="space-y-1 text-[13px]">{p.owners.map((o) => <li key={o.cnic}>{o.name} <span className="text-muted-foreground">· {o.sharePct}%</span></li>)}</ul></div>
              <Button className="w-full" render={<Link href={`/land/${p.id}`} />} nativeButton={false}>Open parcel file</Button>
            </div>
          ) : <p className="text-sm text-muted-foreground">{parcels.length} parcels shown.</p>}
        </Panel>
      </div>
    </>
  );
}
