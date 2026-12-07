"use client";

import { useState } from "react";
import { toast } from "sonner";
import { useData, useStore } from "@/lib/store";
import { ROLE_LABEL } from "@/lib/nav";
import type { PermissionAction, RoleId } from "@/lib/types";
import { PageHeader, Panel } from "@/components/common";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";
import { MODULES, SecurityTabs } from "../tabs";

const ACTIONS: PermissionAction[] = ["view", "create", "edit", "delete", "approve"];

export default function RolesPage() {
  const data = useData();
  const update = useStore((s) => s.update);
  const [roleId, setRoleId] = useState<RoleId>("sales_officer");
  const role = data.roles.find((r) => r.id === roleId)!;
  const locked = roleId === "super_admin";

  const toggle = (mod: (typeof MODULES)[number]["id"], act: PermissionAction, on: boolean) => {
    update((d) => {
      const r = d.roles.find((x) => x.id === roleId)!;
      let list = r.permissions[mod] ?? [];
      list = on ? [...new Set([...list, act, "view" as const])] : act === "view" ? [] : list.filter((a) => a !== act);
      r.permissions[mod] = list;
    }, { action: "Updated", entity: "user", entityId: roleId, summary: `${ROLE_LABEL[roleId]}: ${on ? "granted" : "removed"} ${act} on ${mod}` });
    toast.success("Permission updated", { description: "Takes effect immediately. Switch role in the top bar to try it." });
  };

  return (
    <>
      <PageHeader title="Users & Security" description="Tick what each role may do in each module. Removing View hides the module from the sidebar." />
      <SecurityTabs />
      <div className="grid gap-4 lg:grid-cols-[220px_1fr]">
        <nav className="space-y-0.5">
          {data.roles.map((r) => (
            <button key={r.id} onClick={() => setRoleId(r.id)} className={cn("flex w-full items-center justify-between rounded-md px-2.5 py-2 text-sm", roleId === r.id ? "bg-muted font-medium" : "hover:bg-muted/60")}>
              {ROLE_LABEL[r.id]}<span className="text-xs text-muted-foreground">{data.users.filter((u) => u.roleId === r.id).length}</span>
            </button>
          ))}
        </nav>
        <Panel title={ROLE_LABEL[roleId]} description={locked ? "Super Admin always has full access and cannot be changed." : `${data.users.filter((u) => u.roleId === roleId).map((u) => u.name).join(", ") || "No users"}`} bodyClassName="p-0 overflow-x-auto">
          <table className="w-full text-[13px]">
            <thead className="bg-muted/40 text-xs text-muted-foreground"><tr><th className="px-5 py-2 text-left font-medium">Module</th>{ACTIONS.map((a) => <th key={a} className="px-3 py-2 text-center font-medium capitalize">{a}</th>)}</tr></thead>
            <tbody className="divide-y">
              {MODULES.map((m) => (
                <tr key={m.id}>
                  <td className="px-5 py-2 font-medium">{m.label}</td>
                  {ACTIONS.map((a) => <td key={a} className="px-3 py-2 text-center"><Checkbox disabled={locked} checked={!!role.permissions[m.id]?.includes(a)} onCheckedChange={(v) => toggle(m.id, a, !!v)} aria-label={`${m.label} ${a}`} /></td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>
      </div>
    </>
  );
}
