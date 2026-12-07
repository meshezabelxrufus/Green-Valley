"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Plus, Trash2 } from "lucide-react";
import { useData, useStore } from "@/lib/store";
import { createMember } from "@/lib/actions";
import { CNIC_RE, KYC_ITEMS, PHONE_RE } from "@/lib/validate";
import type { FamilyMember, Nominee } from "@/lib/types";
import { PageHeader, Panel } from "@/components/common";
import { Field, Select, TextInput } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";

export default function NewMemberPage() {
  const data = useData();
  const update = useStore((s) => s.update);
  const router = useRouter();
  const [f, setF] = useState({ name: "", guardianType: "S/O" as "S/O" | "D/O" | "W/O", guardianName: "", cnic: "", phone: "", email: "", address: "", city: "Lahore", gender: "male" as "male" | "female", dob: "1985-01-01", occupation: "" });
  const [family, setFamily] = useState<FamilyMember[]>([]);
  const [nominees, setNominees] = useState<Nominee[]>([{ name: "", relation: "Wife", cnic: "", phone: "", sharePct: 100 }]);
  const [kyc, setKyc] = useState<string[]>([KYC_ITEMS[0]]);
  const [e, setE] = useState<Record<string, string>>({});
  const set = (k: keyof typeof f, v: string) => setF({ ...f, [k]: v });

  const save = () => {
    const err: Record<string, string> = {};
    if (f.name.trim().length < 3) err.name = "Enter the full name";
    if (f.guardianName.trim().length < 3) err.guardianName = "Enter father/husband name";
    if (!CNIC_RE.test(f.cnic)) err.cnic = "Format: 35202-1234567-1";
    else if (data.members.some((m) => m.cnic === f.cnic)) err.cnic = "A member with this CNIC already exists";
    if (!PHONE_RE.test(f.phone)) err.phone = "Format: 0300-1234567";
    if (f.email && !/^\S+@\S+\.\S+$/.test(f.email)) err.email = "Enter a valid email";
    if (f.address.trim().length < 5) err.address = "Enter the address";
    nominees.forEach((n, i) => {
      if (n.name.trim().length < 3) err[`n${i}name`] = "Required";
      if (!CNIC_RE.test(n.cnic)) err[`n${i}cnic`] = "35202-1234567-1";
    });
    if (nominees.length && nominees.reduce((s, n) => s + Number(n.sharePct), 0) !== 100) err.share = "Nominee shares must add up to 100%";
    setE(err);
    if (Object.keys(err).length) { toast.error("Please fix the highlighted fields"); return; }
    let id = "";
    update((d) => { id = createMember(d, { ...f, email: f.email || undefined, occupation: f.occupation || "—", family, nominees: nominees.map((n) => ({ ...n, sharePct: Number(n.sharePct) })), kycDone: kyc }).id; }, { action: "Created", entity: "member", entityId: "new", summary: `Member ${f.name} registered` });
    toast.success(`${f.name} registered`);
    router.push(`/members/${id}`);
  };

  return (
    <>
      <PageHeader title="New member" description="Register a member. KYC can be completed later." actions={<><Button variant="outline" onClick={() => router.back()}>Cancel</Button><Button onClick={save}>Save member</Button></>} />
      <div className="grid gap-4 xl:grid-cols-[1fr_340px]">
        <div className="space-y-4">
          <Panel title="Personal details">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Full name" error={e.name}><TextInput invalid={!!e.name} value={f.name} onChange={(x) => set("name", x.target.value)} /></Field>
              <div className="grid grid-cols-[90px_1fr] gap-2">
                <Field label="Relation"><Select value={f.guardianType} onChange={(v) => setF({ ...f, guardianType: v as "S/O", gender: v === "S/O" ? "male" : "female" })}><option>S/O</option><option>D/O</option><option>W/O</option></Select></Field>
                <Field label="Father / husband name" error={e.guardianName}><TextInput invalid={!!e.guardianName} value={f.guardianName} onChange={(x) => set("guardianName", x.target.value)} /></Field>
              </div>
              <Field label="CNIC" error={e.cnic}><TextInput invalid={!!e.cnic} placeholder="35202-1234567-1" value={f.cnic} onChange={(x) => set("cnic", x.target.value)} /></Field>
              <Field label="Mobile" error={e.phone}><TextInput invalid={!!e.phone} placeholder="0300-1234567" value={f.phone} onChange={(x) => set("phone", x.target.value)} /></Field>
              <Field label="Email (optional)" error={e.email}><TextInput invalid={!!e.email} value={f.email} onChange={(x) => set("email", x.target.value)} /></Field>
              <Field label="Date of birth"><TextInput type="date" value={f.dob} onChange={(x) => set("dob", x.target.value)} /></Field>
              <Field label="Occupation"><TextInput value={f.occupation} onChange={(x) => set("occupation", x.target.value)} /></Field>
              <Field label="City"><TextInput value={f.city} onChange={(x) => set("city", x.target.value)} /></Field>
              <Field label="Address" error={e.address} className="sm:col-span-2"><TextInput invalid={!!e.address} value={f.address} onChange={(x) => set("address", x.target.value)} /></Field>
            </div>
          </Panel>
          <Panel title="Nominees" description={e.share ?? "Who inherits the file. Shares must total 100%."} action={<Button size="sm" variant="outline" onClick={() => setNominees([...nominees, { name: "", relation: "Son", cnic: "", phone: "", sharePct: 0 }])}><Plus /> Add</Button>}>
            <div className="space-y-3">
              {nominees.map((n, i) => (
                <div key={i} className="grid items-end gap-2 sm:grid-cols-[1fr_110px_160px_130px_80px_auto]">
                  <Field label="Name" error={e[`n${i}name`]}><TextInput invalid={!!e[`n${i}name`]} value={n.name} onChange={(x) => setNominees(nominees.map((y, k) => (k === i ? { ...y, name: x.target.value } : y)))} /></Field>
                  <Field label="Relation"><Select value={n.relation} onChange={(v) => setNominees(nominees.map((y, k) => (k === i ? { ...y, relation: v } : y)))}>{["Wife", "Husband", "Son", "Daughter", "Brother", "Sister", "Father", "Mother"].map((r) => <option key={r}>{r}</option>)}</Select></Field>
                  <Field label="CNIC" error={e[`n${i}cnic`]}><TextInput invalid={!!e[`n${i}cnic`]} value={n.cnic} onChange={(x) => setNominees(nominees.map((y, k) => (k === i ? { ...y, cnic: x.target.value } : y)))} /></Field>
                  <Field label="Mobile"><TextInput value={n.phone} onChange={(x) => setNominees(nominees.map((y, k) => (k === i ? { ...y, phone: x.target.value } : y)))} /></Field>
                  <Field label="Share %"><TextInput type="number" value={n.sharePct} onChange={(x) => setNominees(nominees.map((y, k) => (k === i ? { ...y, sharePct: Number(x.target.value) } : y)))} /></Field>
                  <Button variant="ghost" size="icon" aria-label="Remove nominee" onClick={() => setNominees(nominees.filter((_, k) => k !== i))}><Trash2 /></Button>
                </div>
              ))}
            </div>
          </Panel>
          <Panel title="Family" action={<Button size="sm" variant="outline" onClick={() => setFamily([...family, { name: "", relation: "Son" }])}><Plus /> Add</Button>}>
            {family.length === 0 ? <p className="text-sm text-muted-foreground">No family members added.</p> : (
              <div className="space-y-3">
                {family.map((m, i) => (
                  <div key={i} className="grid items-end gap-2 sm:grid-cols-[1fr_130px_160px_auto]">
                    <Field label="Name"><TextInput value={m.name} onChange={(x) => setFamily(family.map((y, k) => (k === i ? { ...y, name: x.target.value } : y)))} /></Field>
                    <Field label="Relation"><Select value={m.relation} onChange={(v) => setFamily(family.map((y, k) => (k === i ? { ...y, relation: v } : y)))}>{["Wife", "Husband", "Son", "Daughter", "Father", "Mother"].map((r) => <option key={r}>{r}</option>)}</Select></Field>
                    <Field label="Date of birth"><TextInput type="date" value={m.dob ?? ""} onChange={(x) => setFamily(family.map((y, k) => (k === i ? { ...y, dob: x.target.value } : y)))} /></Field>
                    <Button variant="ghost" size="icon" aria-label="Remove" onClick={() => setFamily(family.filter((_, k) => k !== i))}><Trash2 /></Button>
                  </div>
                ))}
              </div>
            )}
          </Panel>
        </div>
        <Panel title="KYC checklist" description="Tick the documents received at the counter.">
          <div className="space-y-3">
            {KYC_ITEMS.map((item) => (
              <label key={item} className="flex items-center gap-2.5 text-sm">
                <Checkbox checked={kyc.includes(item)} onCheckedChange={(c) => setKyc(c ? [...kyc, item] : kyc.filter((x) => x !== item))} />
                {item}
              </label>
            ))}
          </div>
        </Panel>
      </div>
    </>
  );
}
