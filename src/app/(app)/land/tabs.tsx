"use client";

import dynamic from "next/dynamic";
import { ModuleTabs } from "@/components/shared";
import { Skeleton } from "@/components/ui/skeleton";

export const LandMap = dynamic(() => import("@/components/land-map"), { ssr: false, loading: () => <Skeleton className="h-[520px] w-full rounded-xl" /> });

export function LandTabs() {
  return (
    <ModuleTabs
      tabs={[
        { href: "/land", label: "Register", exact: true },
        { href: "/land/map", label: "Map" },
        { href: "/land/pipeline", label: "Acquisition pipeline" },
      ]}
    />
  );
}
