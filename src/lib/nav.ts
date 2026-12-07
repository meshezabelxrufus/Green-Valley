import {
  LayoutDashboard, Map, Grid3x3, Users, Landmark, FileText, Receipt, Wrench, Scale, ShieldCheck, Settings,
  type LucideIcon,
} from "lucide-react";
import type { DemoData, ModuleId, PermissionAction, RoleId } from "./types";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  module: ModuleId;
  children?: { href: string; label: string }[];
}

export const NAV: { section: string; items: NavItem[] }[] = [
  {
    section: "Overview",
    items: [{ href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, module: "dashboard" }],
  },
  {
    section: "Property",
    items: [
      { href: "/land", label: "Land", icon: Map, module: "land" },
      { href: "/plots", label: "Plots & Sales", icon: Grid3x3, module: "plots" },
      { href: "/members", label: "Members", icon: Users, module: "members" },
    ],
  },
  {
    section: "Finance",
    items: [
      { href: "/accounts", label: "Accounts", icon: Landmark, module: "accounts" },
      { href: "/billing", label: "Billing & Recovery", icon: Receipt, module: "billing" },
    ],
  },
  {
    section: "Operations",
    items: [
      { href: "/service", label: "Service Requests", icon: Wrench, module: "service" },
      { href: "/legal", label: "Legal", icon: Scale, module: "legal" },
      { href: "/documents", label: "Documents", icon: FileText, module: "documents" },
    ],
  },
  {
    section: "Admin",
    items: [
      { href: "/security", label: "Users & Security", icon: ShieldCheck, module: "security" },
      { href: "/settings", label: "Settings", icon: Settings, module: "dashboard" },
    ],
  },
];

export function can(data: DemoData, roleId: RoleId, module: ModuleId, action: PermissionAction = "view"): boolean {
  const role = data.roles.find((r) => r.id === roleId);
  return !!role?.permissions[module]?.includes(action);
}

export const ROLE_LABEL: Record<RoleId, string> = {
  super_admin: "Super Admin",
  land_officer: "Land Officer",
  sales_officer: "Sales / Plot Officer",
  accountant: "Accountant",
  legal_officer: "Legal Officer",
  front_desk: "Front Desk",
};
