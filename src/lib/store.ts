"use client";

import { create } from "zustand";
import { produce, setAutoFreeze } from "immer";
import { get as idbGet, set as idbSet, del as idbDel } from "idb-keyval";
import { DATA_VERSION, DEMO_TODAY } from "./config";
import type { AuditEntry, DemoData, RoleId } from "./types";

setAutoFreeze(false);

const DATA_KEY = "gv-erp-data";
const SESSION_KEY = "gv-erp-session";

/** The user each role "logs in" as when the presenter switches roles. */
export const ROLE_USER: Record<RoleId, string> = {
  super_admin: "u1",
  land_officer: "u2",
  sales_officer: "u3",
  accountant: "u5",
  legal_officer: "u7",
  front_desk: "u8",
};

/** Timestamp for actions taken in the demo: the demo's date + the real clock time. */
export function nowISO(): string {
  const t = new Date();
  const hh = String(t.getHours()).padStart(2, "0");
  const mm = String(t.getMinutes()).padStart(2, "0");
  const ss = String(t.getSeconds()).padStart(2, "0");
  return `${DEMO_TODAY}T${hh}:${mm}:${ss}`;
}

/** `by` overrides who did it, e.g. a member acting on the resident portal. */
type AuditInput = Omit<AuditEntry, "id" | "at" | "userId" | "ip"> & { by?: string };

interface Store {
  data: DemoData | null;
  status: "idle" | "loading" | "ready";
  loggedIn: boolean;
  roleId: RoleId;
  userId: string;
  init: () => Promise<void>;
  /** Change data. Pass audit to record it in the audit log (one or more entries). */
  update: (fn: (d: DemoData) => void, audit?: AuditInput | AuditInput[]) => void;
  reset: () => Promise<void>;
  setRole: (roleId: RoleId) => void;
  login: (roleId?: RoleId) => void;
  logout: () => void;
}

let saveTimer: ReturnType<typeof setTimeout> | null = null;
function scheduleSave(data: DemoData) {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => void idbSet(DATA_KEY, data), 400);
}

function saveSession(s: { loggedIn: boolean; roleId: RoleId }) {
  localStorage.setItem(SESSION_KEY, JSON.stringify(s));
}

async function freshSeed(): Promise<DemoData> {
  const { generateSeed } = await import("./seed/seed");
  return generateSeed();
}

export const useStore = create<Store>((set, get) => ({
  data: null,
  status: "idle",
  loggedIn: false,
  roleId: "super_admin",
  userId: ROLE_USER.super_admin,

  init: async () => {
    if (get().status !== "idle") return;
    set({ status: "loading" });
    try {
      const s = JSON.parse(localStorage.getItem(SESSION_KEY) ?? "null");
      if (s) set({ loggedIn: !!s.loggedIn, roleId: s.roleId, userId: ROLE_USER[s.roleId as RoleId] ?? "u1" });
    } catch {}
    let data = (await idbGet(DATA_KEY).catch(() => undefined)) as DemoData | undefined;
    if (!data || data.version !== DATA_VERSION) {
      data = await freshSeed();
      void idbSet(DATA_KEY, data);
    }
    set({ data, status: "ready" });
  },

  update: (fn, audit) => {
    const { data, userId } = get();
    if (!data) return;
    const next = produce(data, (d) => {
      fn(d);
      if (audit) {
        const ip = d.sessions.find((x) => x.userId === userId)?.ip ?? "192.168.10.24";
        const list = Array.isArray(audit) ? audit : [audit];
        for (const a of list) {
          const { by, ...rest } = a;
          d.audit.unshift({ ...rest, id: `au${d.audit.length + 1}`, at: nowISO(), userId: by ?? userId, ip: by ? "39.48.112.7" : ip });
        }
      }
    });
    set({ data: next });
    scheduleSave(next);
  },

  reset: async () => {
    await idbDel(DATA_KEY);
    const data = await freshSeed();
    await idbSet(DATA_KEY, data);
    set({ data });
  },

  setRole: (roleId) => {
    set({ roleId, userId: ROLE_USER[roleId] });
    saveSession({ loggedIn: get().loggedIn, roleId });
  },
  login: (roleId) => {
    const r = roleId ?? get().roleId;
    set({ loggedIn: true, roleId: r, userId: ROLE_USER[r] });
    saveSession({ loggedIn: true, roleId: r });
  },
  logout: () => {
    set({ loggedIn: false });
    saveSession({ loggedIn: false, roleId: get().roleId });
  },
}));

/** Data is guaranteed loaded inside the app shell. */
export function useData(): DemoData {
  return useStore((s) => s.data) as DemoData;
}
