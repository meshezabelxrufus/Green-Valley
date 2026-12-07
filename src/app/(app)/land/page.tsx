"use client";

import Link from "next/link";
import { Plus } from "lucide-react";
import { useData } from "@/lib/store";
import { fmtArea, pkr, totalKanal } from "@/lib/format";
import { LAND_STATUS, LAND_STATUS_ORDER } from "@/lib/status";
import { landSummary } from "@/lib/selectors";
import type { LandParcel } from "@/lib/types";
import { PageHeader, StatusBadge } from "@/components/common";
import { DataTable, useUrlParam, type Column } from "@/components/data-table";
import { MiniStat } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { LandTabs } from "./tabs";
import { landPaid } from "@/lib/land";

export default function LandPage() {
  const data = useData();
  const status = useUrlParam("status");
  const s = landSummary(data);
  const committed = data.land.filter((l) => l.agreement);
  const owed = committed.reduce((a, l) => a + l.totalPrice - landPaid(l), 0);

  const columns: Column<LandParcel>[] = [
    { key: "code", header: "Parcel", cell: (l) => <span className="font-mono text-xs font-medium">{l.code}</span>, sort: (l) => l.code, csv: (l) => l.code },
    { key: "mauza", header: "Mauza", cell: (l) => l.mauza, sort: (l) => l.mauza },
    { key: "khasra", header: "Khasra / Khewat", cell: (l) => <span className="tnum">{l.khasraNo} / {l.khewatNo}</span>, csv: (l) => `${l.khasraNo}/${l.khewatNo}` },
    { key: "owners", header: "Owners", cell: (l) => <span className="line-clamp-1 max-w-[220px]">{l.owners.map((o) => o.name).join(", ")}</span>, csv: (l) => l.owners.map((o) => o.name).join("; ") },
    { key: "area", header: "Area", cell: (l) => fmtArea(l.areaKanal, l.areaMarla), sort: (l) => totalKanal(l.areaKanal, l.areaMarla), csv: (l) => String(totalKanal(l.areaKanal, l.areaMarla)), align: "right" },
    { key: "price", header: "Price", cell: (l) => pkr(l.totalPrice), sort: (l) => l.totalPrice, align: "right" },
    { key: "paid", header: "Paid", cell: (l) => (l.agreement ? `${Math.round((landPaid(l) / l.totalPrice) * 100)}%` : "—"), sort: (l) => landPaid(l) / l.totalPrice, align: "right" },
    { key: "status", header: "Stage", cell: (l) => <StatusBadge tone={LAND_STATUS[l.status].tone}>{LAND_STATUS[l.status].label}</StatusBadge>, sort: (l) => LAND_STATUS_ORDER.indexOf(l.status), csv: (l) => LAND_STATUS[l.status].label },
  ];

  return (
    <>
      <PageHeader title="Land" description="Every parcel the society is buying or owns, from first talks to mutation." actions={<Button render={<Link href="/land/new" />} nativeButton={false}><Plus /> Add parcel</Button>} />
      <LandTabs />
      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        <MiniStat label="Parcels" value={data.land.length} sub={`${Math.round(s.acquired + s.pipeline)} Kanal in total`} />
        <MiniStat label="Acquired" value={`${Math.round(s.acquired)} Kanal`} sub="Mutation done or acquired" tone="good" />
        <MiniStat label="In pipeline" value={`${Math.round(s.pipeline)} Kanal`} sub={`${data.land.filter((l) => !["acquired", "mutation_done"].includes(l.status)).length} parcels`} />
        <MiniStat label="Owed to landowners" value={pkr(owed)} sub={`${committed.length} signed agreements`} />
      </div>
      <DataTable
        rows={data.land}
        columns={columns}
        search={(l) => `${l.code} ${l.mauza} ${l.khasraNo} ${l.khewatNo} ${l.owners.map((o) => o.name + " " + o.cnic).join(" ")}`}
        filters={[
          { key: "status", label: "Stage", options: LAND_STATUS_ORDER.map((x) => ({ value: x, label: LAND_STATUS[x].label })), test: (l, v) => l.status === v },
          { key: "mauza", label: "Mauza", options: [...new Set(data.land.map((l) => l.mauza))].sort().map((m) => ({ value: m, label: m })), test: (l, v) => l.mauza === v },
        ]}
        initialFilters={status ? { status } : undefined}
        rowHref={(l) => `/land/${l.id}`}
        exportName="land-register"
      />
    </>
  );
}
