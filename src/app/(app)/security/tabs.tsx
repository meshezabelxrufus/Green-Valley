"use client";

import { ModuleTabs } from "@/components/shared";
import type { ModuleId } from "@/lib/types";

export function SecurityTabs() {
  return (
    <ModuleTabs
      tabs={[
        { href: "/security", label: "Users", exact: true },
        { href: "/security/roles", label: "Roles & permissions" },
        { href: "/security/approvals", label: "Approval rules" },
        { href: "/security/audit", label: "Audit log" },
        { href: "/security/sessions", label: "Sessions" },
        { href: "/security/policy", label: "Password & IP policy" },
      ]}
    />
  );
}

export const MODULES: { id: ModuleId; label: string }[] = [
  { id: "dashboard", label: "Dashboard" }, { id: "land", label: "Land" }, { id: "plots", label: "Plots & Sales" }, { id: "members", label: "Members" },
  { id: "accounts", label: "Accounts" }, { id: "billing", label: "Billing & Recovery" }, { id: "service", label: "Service Requests" }, { id: "legal", label: "Legal" },
  { id: "documents", label: "Documents" }, { id: "security", label: "Users & Security" }, { id: "assistant", label: "AI Assistant" },
];
