import type { LandParcel } from "./types";

export const landPaid = (l: LandParcel) => l.payments.filter((p) => p.paidDate).reduce((s, p) => s + p.amount, 0);

/** Why a parcel cannot move on yet, or null if it can. */
export function landBlocker(l: LandParcel): string | null {
  if (l.status === "legally_verified" && !l.payments.some((p) => p.paidDate)) return "Pay the advance first";
  if (l.status === "payment_in_progress" && landPaid(l) < l.totalPrice) return "Clear all payments first";
  if (l.status === "acquired") return "Complete";
  return null;
}

export const LAND_NEXT_LABEL: Partial<Record<LandParcel["status"], string>> = {
  negotiation: "Sign agreement", agreement: "Verify Fard", fard_verified: "Legal clearance", legally_verified: "Start payments", payment_in_progress: "Record mutation", mutation_done: "Mark acquired",
};
