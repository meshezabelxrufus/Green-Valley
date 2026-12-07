"use client";

import { useState } from "react";
import { toast } from "sonner";
import { KeyRound, Plus } from "lucide-react";
import { useData, useStore } from "@/lib/store";
import { fmtDateTime } from "@/lib/format";
import { ROLE_LABEL } from "@/lib/nav";
import { PHONE_RE } from "@/lib/validate";
import type { RoleId, User } from "@/lib/types";
import { PageHeader, StatusBadge } from "@/components/common";
import { DataTable, type Column } from "@/components/data-table";
import { Field, MiniStat, Select, TextInput } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { SecurityTabs } from "./tabs";

export default function UsersPage() {
  const data = useData();
  const update = useStore((s) => s.update);
  const me = useStore((s) => s.userId);
  const [edit, setEdit] = useState<Partial<User> | null>(null);
  const [e, setE] = useState<Record<string, string>>({});

  const toggle = (u: User) => {
    if (u.id === me) { toast.error("You can't deactivate your own account"); return; }
    update((d) => { d.users.find((x) => x.id === u.id)!.active = !u.active; if (u.active) d.sessions = d.sessions.filter((s) => s.userId !== u.id); }, { action: "Updated", entity: "user", entityId: u.id, summary: `${u.name} ${u.active ? "deactivated" : "activated"}`, oldValue: u.active ? "active" : "inactive", newValue: u.active ? "inactive" : "active" });
    toast.success(`${u.name} ${u.active ? "deactivated, sessions ended" : "activated"}`);
  };
  const save = () => {
    if (!edit) return;
    const err: Record<string, string> = {};
    if ((edit.name ?? "").trim().length < 3) err.name = "Required";
    if (!/^[a-z0-9.]{3,}$/.test(edit.username ?? "")) err.username = "Lowercase letters, digits, dots";
    else if (data.users.some((u) => u.username === edit.username && u.id !== edit.id)) err.username = "Already taken";
    if (!/^\S+@\S+\.\S+$/.test(edit.email ?? "")) err.email = "Enter a valid email";
    if (!PHONE_RE.test(edit.phone ?? "")) err.phone = "0300-1234567";
    setE(err);
    if (Object.keys(err).length) return;
    const isNew = !edit.id;
    update((d) => {
      if (isNew) d.users.push({ id: `u${d.users.length + 1}${Date.now() % 1000}`, name: edit.name!, username: edit.username!, email: edit.email!, phone: edit.phone!, roleId: edit.roleId as RoleId, active: true, lastLogin: "" });
      else Object.assign(d.users.find((u) => u.id === edit.id)!, { name: edit.name, username: edit.username, email: edit.email, phone: edit.phone, roleId: edit.roleId });
    }, { action: isNew ? "Created" : "Updated", entity: "user", entityId: edit.id ?? "new", summary: `${isNew ? "User created" : "User updated"}: ${edit.name} (${ROLE_LABEL[edit.roleId as RoleId]})` });
    toast.success(isNew ? "User created" : "User updated", { description: isNew ? "A temporary password was sent by SMS. They must change it on first login." : undefined });
    setEdit(null);
  };

  const columns: Column<User>[] = [
    { key: "name", header: "Name", cell: (u) => <div><div className="font-medium">{u.name}{u.id === me && <span className="ml-1.5 text-xs text-muted-foreground">(you)</span>}</div><div className="text-xs text-muted-foreground">{u.email}</div></div>, sort: (u) => u.name, csv: (u) => u.name },
    { key: "username", header: "Username", cell: (u) => <span className="font-mono text-xs">{u.username}</span>, csv: (u) => u.username },
    { key: "role", header: "Role", cell: (u) => ROLE_LABEL[u.roleId], sort: (u) => u.roleId, csv: (u) => ROLE_LABEL[u.roleId] },
    { key: "phone", header: "Mobile", cell: (u) => u.phone },
    { key: "last", header: "Last login", cell: (u) => (u.lastLogin ? fmtDateTime(u.lastLogin) : "Never"), sort: (u) => u.lastLogin, csv: (u) => u.lastLogin },
    { key: "status", header: "Status", cell: (u) => <StatusBadge tone={u.active ? "good" : "neutral"}>{u.active ? "Active" : "Inactive"}</StatusBadge>, sort: (u) => String(u.active) },
    { key: "act", header: "", cell: (u) => <div className="flex items-center justify-end gap-2" onClick={(ev) => ev.stopPropagation()}><Button size="xs" variant="ghost" onClick={() => toast.success(`Password reset link sent to ${u.phone}`)}><KeyRound /> Reset</Button><Switch checked={u.active} onCheckedChange={() => toggle(u)} aria-label={`Active: ${u.name}`} /></div> },
  ];

  return (
    <>
      <PageHeader title="Users & Security" description="Staff accounts, what each role can do, and a record of every change." actions={<Button onClick={() => { setE({}); setEdit({ roleId: "front_desk", name: "", username: "", email: "", phone: "" }); }}><Plus /> New user</Button>} />
      <SecurityTabs />
      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        <MiniStat label="Users" value={data.users.length} sub={`${data.users.filter((u) => u.active).length} active`} />
        <MiniStat label="Roles" value={data.roles.length} />
        <MiniStat label="Live sessions" value={data.sessions.length} />
        <MiniStat label="Audit entries" value={data.audit.length.toLocaleString("en-PK")} />
      </div>
      <DataTable rows={data.users} columns={columns} search={(u) => `${u.name} ${u.username} ${u.email}`} onRowClick={(u) => { setE({}); setEdit({ ...u }); }} exportName="users"
        filters={[{ key: "role", label: "Role", options: Object.entries(ROLE_LABEL).map(([k, v]) => ({ value: k, label: v })), test: (u, v) => u.roleId === v }, { key: "active", label: "Status", options: [{ value: "1", label: "Active" }, { value: "0", label: "Inactive" }], test: (u, v) => u.active === (v === "1") }]} />
      <Dialog open={!!edit} onOpenChange={(o) => !o && setEdit(null)}>
        {edit && (
          <DialogContent>
            <DialogHeader><DialogTitle>{edit.id ? `Edit ${edit.name}` : "New user"}</DialogTitle><DialogDescription>Role decides which modules they see and what they can approve.</DialogDescription></DialogHeader>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Full name" error={e.name}><TextInput invalid={!!e.name} value={edit.name} onChange={(x) => setEdit({ ...edit, name: x.target.value })} /></Field>
              <Field label="Username" error={e.username}><TextInput invalid={!!e.username} value={edit.username} onChange={(x) => setEdit({ ...edit, username: x.target.value })} /></Field>
              <Field label="Email" error={e.email}><TextInput invalid={!!e.email} value={edit.email} onChange={(x) => setEdit({ ...edit, email: x.target.value })} /></Field>
              <Field label="Mobile" error={e.phone}><TextInput invalid={!!e.phone} value={edit.phone} onChange={(x) => setEdit({ ...edit, phone: x.target.value })} /></Field>
              <Field label="Role" className="sm:col-span-2"><Select value={edit.roleId!} onChange={(v) => setEdit({ ...edit, roleId: v as RoleId })}>{Object.entries(ROLE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
            </div>
            <DialogFooter><Button variant="outline" onClick={() => setEdit(null)}>Cancel</Button><Button onClick={save}>{edit.id ? "Save" : "Create user"}</Button></DialogFooter>
          </DialogContent>
        )}
      </Dialog>
    </>
  );
}
