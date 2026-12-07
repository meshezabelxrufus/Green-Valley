"use client";

import { create } from "zustand";

const KEY = "gv-portal-member";

interface PortalSession {
  memberId: string | null;
  ready: boolean;
  load: () => void;
  signIn: (id: string) => void;
  signOut: () => void;
}

/** Resident portal session, separate from the staff session. Demo only: no real auth. */
export const usePortal = create<PortalSession>((set) => ({
  memberId: null,
  ready: false,
  load: () => set({ memberId: localStorage.getItem(KEY), ready: true }),
  signIn: (id) => { localStorage.setItem(KEY, id); set({ memberId: id }); },
  signOut: () => { localStorage.removeItem(KEY); set({ memberId: null }); },
}));

/** A PSID-style reference for paying through 1Bill / Raast in the demo. */
export const psid = (ref: string) => {
  let h = 7;
  for (const c of ref) h = (h * 31 + c.charCodeAt(0)) % 1_000_000_007;
  return `1001${String(h).padStart(10, "0")}`;
};
