import type { ServiceCategory, Staff } from "@/lib/types";

export const CATEGORY: Record<ServiceCategory, { label: string; dept: Staff["department"] }> = {
  plumbing: { label: "Plumbing / water", dept: "maintenance" },
  electricity: { label: "Electricity", dept: "electrical" },
  security: { label: "Security", dept: "security" },
  sanitation: { label: "Sanitation / garbage", dept: "sanitation" },
  roads: { label: "Roads", dept: "maintenance" },
  streetlights: { label: "Street lights", dept: "electrical" },
  parks: { label: "Parks", dept: "horticulture" },
  other: { label: "Other", dept: "maintenance" },
};
export const PRIORITY = { high: { label: "High", tone: "critical" }, medium: { label: "Medium", tone: "warning" }, low: { label: "Low", tone: "neutral" } } as const;
export const SOURCE = { office: "Front desk", portal: "Resident portal", phone: "Phone" } as const;
