"use client";

import { ModuleTabs } from "@/components/shared";
import { useData } from "@/lib/store";

export function PlotTabs() {
  const d = useData();
  return (
    <ModuleTabs
      tabs={[
        { href: "/plots", label: "Plot map", exact: true },
        { href: "/plots/inventory", label: "Inventory" },
        { href: "/plots/transfers", label: "Transfers", count: d.transfers.filter((t) => t.status === "pending_approval").length || undefined },
        { href: "/plots/ballot", label: "Balloting" },
        { href: "/plots/possession", label: "Possession" },
      ]}
    />
  );
}
