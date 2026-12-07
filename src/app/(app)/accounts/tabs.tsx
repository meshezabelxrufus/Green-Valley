"use client";

import { ModuleTabs } from "@/components/shared";
import { useData } from "@/lib/store";
import type { DemoData, EntityRef, Voucher } from "@/lib/types";

export function AccountTabs() {
  const d = useData();
  const pending = d.vouchers.filter((v) => v.status === "pending_approval").length;
  const unmatched = d.bankStatement.filter((l) => !l.matchedVoucherId).length;
  return (
    <ModuleTabs
      tabs={[
        { href: "/accounts", label: "Vouchers", exact: true, count: pending || undefined },
        { href: "/accounts/receive", label: "Receive payment" },
        { href: "/accounts/chart", label: "Chart of accounts" },
        { href: "/accounts/bank", label: "Bank reconciliation", count: unmatched || undefined },
        { href: "/accounts/reports", label: "Reports" },
      ]}
    />
  );
}

export const V_STATUS = {
  draft: { label: "Draft", tone: "neutral" },
  pending_approval: { label: "Pending approval", tone: "warning" },
  posted: { label: "Posted", tone: "good" },
  rejected: { label: "Rejected", tone: "critical" },
} as const;

export const V_TYPE = { RV: "Receipt", PV: "Payment", JV: "Journal" } as const;

/** Where the voucher came from, as a link. */
export function sourceLink(d: DemoData, ref?: EntityRef): { href: string; label: string } | null {
  if (!ref) return null;
  switch (ref.kind) {
    case "booking": {
      const b = d.bookings.find((x) => x.id === ref.id);
      const p = b && d.plots.find((x) => x.id === b.plotId);
      return p ? { href: `/plots/${p.id}`, label: `Plot ${p.plotNo}` } : null;
    }
    case "plot": return { href: `/plots/${ref.id}`, label: `Plot ${d.plots.find((x) => x.id === ref.id)?.plotNo ?? ""}` };
    case "bill": return { href: `/billing?bill=${ref.id}`, label: d.bills.find((x) => x.id === ref.id)?.billNo ?? "Bill" };
    case "land": return { href: `/land/${ref.id}`, label: `Khasra ${d.land.find((x) => x.id === ref.id)?.khasraNo ?? ""}` };
    case "transfer": return { href: `/plots/transfers`, label: d.transfers.find((x) => x.id === ref.id)?.transferNo ?? "Transfer" };
    case "member": return { href: `/members/${ref.id}`, label: d.members.find((x) => x.id === ref.id)?.name ?? "Member" };
    default: return null;
  }
}

export function partyOf(d: DemoData, v: Voucher) {
  const l = v.lines.find((x) => x.memberId) ?? v.lines.find((x) => x.landId);
  if (l?.memberId) return d.members.find((m) => m.id === l.memberId)?.name ?? "";
  if (l?.landId) { const p = d.land.find((x) => x.id === l.landId); return p ? p.owners.map((o) => o.name).join(", ") : ""; }
  return "";
}
