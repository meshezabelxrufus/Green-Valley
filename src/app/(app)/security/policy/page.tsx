"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Plus, Trash2 } from "lucide-react";
import { useData, useStore } from "@/lib/store";
import type { SecuritySettings } from "@/lib/types";
import { PageHeader, Panel } from "@/components/common";
import { Field, TextInput } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { SecurityTabs } from "../tabs";

const IP_RE = /^(\d{1,3}\.){3}\d{1,3}(\/\d{1,2})?$/;

export default function PolicyPage() {
  const data = useData();
  const update = useStore((s) => s.update);
  const [s, setS] = useState<SecuritySettings>(() => structuredClone(data.security));
  const [ip, setIp] = useState({ ip: "", label: "" });
  const dirty = JSON.stringify(s) !== JSON.stringify(data.security);
  const pp = s.passwordPolicy;
  const setPP = (p: Partial<SecuritySettings["passwordPolicy"]>) => setS({ ...s, passwordPolicy: { ...pp, ...p } });
  const save = () => {
    update((d) => { d.security = s; }, { action: "Updated", entity: "user", entityId: "security", summary: "Security policy updated", oldValue: JSON.stringify(data.security.passwordPolicy), newValue: JSON.stringify(s.passwordPolicy) });
    toast.success("Security policy saved");
  };
  const addIp = () => {
    if (!IP_RE.test(ip.ip)) { toast.error("Enter an IP like 203.99.180.10 or a range like 192.168.1.0/24"); return; }
    setS({ ...s, ipWhitelist: [...s.ipWhitelist, { ip: ip.ip, label: ip.label || "—" }] });
    setIp({ ip: "", label: "" });
  };

  return (
    <>
      <PageHeader title="Users & Security" description="Password rules, lockout, session timeout and which networks can reach the system." actions={<><Button variant="outline" disabled={!dirty} onClick={() => setS(structuredClone(data.security))}>Discard</Button><Button disabled={!dirty} onClick={save}>Save policy</Button></>} />
      <SecurityTabs />
      <div className="grid gap-4 xl:grid-cols-2">
        <Panel title="Passwords and sign-in">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Minimum length"><TextInput type="number" min={6} value={pp.minLength} onChange={(e) => setPP({ minLength: Number(e.target.value) })} /></Field>
            <Field label="Expires after (days)"><TextInput type="number" value={pp.expiryDays} onChange={(e) => setPP({ expiryDays: Number(e.target.value) })} /></Field>
            <Field label="Lock account after failed attempts"><TextInput type="number" value={pp.lockoutAttempts} onChange={(e) => setPP({ lockoutAttempts: Number(e.target.value) })} /></Field>
            <Field label="Idle session timeout (minutes)"><TextInput type="number" value={s.sessionTimeoutMinutes} onChange={(e) => setS({ ...s, sessionTimeoutMinutes: Number(e.target.value) })} /></Field>
          </div>
          <div className="mt-4 space-y-3 text-sm">
            {([["requireUpper", "Require an uppercase letter"], ["requireNumber", "Require a number"], ["requireSymbol", "Require a symbol"]] as const).map(([k, l]) => <label key={k} className="flex items-center justify-between">{l}<Switch checked={pp[k]} onCheckedChange={(v) => setPP({ [k]: v })} /></label>)}
          </div>
        </Panel>
        <Panel title="IP whitelist" description="When on, staff can sign in only from these networks." action={<Switch checked={s.ipWhitelistEnabled} onCheckedChange={(v) => setS({ ...s, ipWhitelistEnabled: v })} aria-label="Enable IP whitelist" />}>
          <ul className="mb-3 divide-y rounded-lg border text-[13px]">
            {s.ipWhitelist.map((x, i) => <li key={x.ip + i} className="flex items-center gap-3 px-3 py-2"><span className="font-mono">{x.ip}</span><span className="flex-1 text-muted-foreground">{x.label}</span><Button size="icon-sm" variant="ghost" aria-label="Remove" onClick={() => setS({ ...s, ipWhitelist: s.ipWhitelist.filter((_, k) => k !== i) })}><Trash2 /></Button></li>)}
          </ul>
          <div className="flex gap-2"><TextInput placeholder="203.99.180.10" value={ip.ip} onChange={(e) => setIp({ ...ip, ip: e.target.value })} /><TextInput placeholder="Label, e.g. Site office" value={ip.label} onChange={(e) => setIp({ ...ip, label: e.target.value })} /><Button variant="outline" onClick={addIp}><Plus /> Add</Button></div>
        </Panel>
      </div>
    </>
  );
}
