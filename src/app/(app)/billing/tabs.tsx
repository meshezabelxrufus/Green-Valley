"use client";

import { ModuleTabs } from "@/components/shared";
import { DEMO_TODAY } from "@/lib/config";
import type { Bill } from "@/lib/types";

export function BillingTabs() {
  return (
    <ModuleTabs
      tabs={[
        { href: "/billing", label: "Bills", exact: true },
        { href: "/billing/generate", label: "Generate bills" },
        { href: "/billing/recovery", label: "Recovery" },
        { href: "/billing/setup", label: "Charges & penalties" },
      ]}
    />
  );
}

export const billStatus = (b: Bill): "paid" | "partial" | "overdue" | "unpaid" =>
  b.status === "paid" ? "paid" : b.dueDate < DEMO_TODAY ? "overdue" : b.paidAmount > 0 ? "partial" : "unpaid";

export const BILL_STATUS = {
  paid: { label: "Paid", tone: "good" },
  partial: { label: "Part paid", tone: "info" },
  unpaid: { label: "Unpaid", tone: "warning" },
  overdue: { label: "Overdue", tone: "critical" },
} as const;
