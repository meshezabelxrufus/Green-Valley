"use client";

import { ModuleTabs } from "@/components/shared";
import { useData } from "@/lib/store";

export function LegalTabs() {
  const d = useData();
  return (
    <ModuleTabs
      tabs={[
        { href: "/legal", label: "Cases", exact: true },
        { href: "/legal/calendar", label: "Hearing calendar" },
        { href: "/legal/notices", label: "Notices", count: d.notices.filter((n) => n.status === "sent").length || undefined },
      ]}
    />
  );
}

export const CASE_CATEGORY = { land_dispute: "Land dispute", recovery: "Recovery", transfer_dispute: "Transfer dispute", encroachment: "Encroachment", consumer: "Consumer court", other: "Other" } as const;
export const NOTICE_STATUS = { draft: { label: "Draft", tone: "neutral" }, sent: { label: "Sent, awaiting reply", tone: "warning" }, replied: { label: "Replied", tone: "good" }, escalated: { label: "Escalated to court", tone: "critical" } } as const;
export const NOTICE_TYPE = { recovery: "Recovery of dues", encroachment: "Encroachment", cancellation: "Cancellation of file", show_cause: "Show cause", other: "Other" } as const;
