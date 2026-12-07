// Labels and colors for every status in the app, so badges, charts and the plot map agree.
// Chart/series colors come from the validated reference palette (dataviz skill),
// assigned in fixed slot order.

import type { CaseStatus, KycStatus, LandStatus, PlotStatus, ServiceStatus } from "./types";

export const SERIES = {
  light: ["#257de0", "#f47230", "#00b894", "#f2a600", "#ee7fac", "#008a17", "#6a4ce2", "#ec4647"],
  dark: ["#338ced", "#e76624", "#00a888", "#d28e05", "#e24d8b", "#0aac23", "#9887ef", "#eb6263"],
};

/** Ordinal blue ramp for ordered stages (light: start at step 250). */
export const ORDINAL_BLUE = ["#84b9f3", "#6aabf1", "#519ced", "#338ced", "#257de0", "#2370cd", "#1b64be", "#1757ac"];

export type Tone = "neutral" | "info" | "good" | "warning" | "critical" | "brand";

export const PLOT_STATUS: Record<PlotStatus, { label: string; slot: number }> = {
  available: { label: "Available", slot: 0 },
  reserved: { label: "Reserved", slot: 1 },
  booked: { label: "Booked", slot: 2 },
  allotted: { label: "Allotted", slot: 3 },
  possession: { label: "Possession", slot: 4 },
};
export const PLOT_STATUS_ORDER: PlotStatus[] = ["available", "reserved", "booked", "allotted", "possession"];

export const LAND_STATUS: Record<LandStatus, { label: string; tone: Tone; step: number }> = {
  negotiation: { label: "Negotiation", tone: "neutral", step: 0 },
  agreement: { label: "Agreement", tone: "info", step: 1 },
  fard_verified: { label: "Fard verified", tone: "info", step: 2 },
  legally_verified: { label: "Legally verified", tone: "info", step: 3 },
  payment_in_progress: { label: "Payment in progress", tone: "warning", step: 4 },
  mutation_done: { label: "Mutation done", tone: "brand", step: 5 },
  acquired: { label: "Acquired", tone: "good", step: 6 },
};
export const LAND_STATUS_ORDER: LandStatus[] = ["negotiation", "agreement", "fard_verified", "legally_verified", "payment_in_progress", "mutation_done", "acquired"];

export const SERVICE_STATUS: Record<ServiceStatus, { label: string; tone: Tone }> = {
  new: { label: "New", tone: "critical" },
  assigned: { label: "Assigned", tone: "warning" },
  in_progress: { label: "In progress", tone: "info" },
  resolved: { label: "Resolved", tone: "good" },
};

export const KYC_STATUS: Record<KycStatus, { label: string; tone: Tone }> = {
  pending: { label: "Pending", tone: "warning" },
  partial: { label: "Partial", tone: "info" },
  verified: { label: "Verified", tone: "good" },
  rejected: { label: "Rejected", tone: "critical" },
};

export const CASE_STATUS: Record<CaseStatus, { label: string; tone: Tone }> = {
  filed: { label: "Filed", tone: "info" },
  hearing: { label: "Under hearing", tone: "warning" },
  reserved: { label: "Judgment reserved", tone: "brand" },
  decided: { label: "Decided", tone: "good" },
  appeal: { label: "In appeal", tone: "critical" },
  closed: { label: "Closed", tone: "neutral" },
};
