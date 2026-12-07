// Everything needed to rebrand the demo lives here.

export const SOCIETY = {
  name: "Green Valley Housing Society",
  shortName: "Green Valley",
  code: "GV", // prefix for document numbers
  tagline: "Building communities since 2024",
  address: "Head Office, 14-Main Boulevard, Green Valley, Raiwind Road, Lahore",
  phone: "042-35123456",
  email: "info@greenvalley.example",
  website: "greenvalley.example",
  ntn: "1234567-8",
  approvalAuthority: "LDA Approved Scheme (demo)",
  // Map centre for the land map (near Raiwind Road, Lahore)
  mapCenter: [31.392, 74.265] as [number, number],
};

/**
 * The demo's "today". The seed builds 2 years of history up to this date, and
 * dashboards treat it as the current date, so the data looks the same every run.
 */
export const DEMO_TODAY = "2026-12-06";

/** Bump when the seed shape changes, so stored browser data is replaced. */
export const DATA_VERSION = 1;

export const RANDOM_SEED = 20261206;

/** Vouchers at or above this amount need approval. */
export const VOUCHER_APPROVAL_THRESHOLD = 5_000_000;

/** Monthly collection target shown on the dashboard. */
export const MONTHLY_COLLECTION_TARGET = 180_000_000;
