"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { useData, useStore } from "@/lib/store";
import { DEMO_TODAY, SOCIETY } from "@/lib/config";
import { createCase } from "@/lib/actions";
import type { EntityRef, LegalCase } from "@/lib/types";
import { PageHeader, Panel } from "@/components/common";
import { Field, Select, TextInput } from "@/components/kit";
import { MemberPicker } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { CASE_CATEGORY, LegalTabs } from "../tabs";

export default function NewCasePage() {
  const data = useData();
  const update = useStore((s) => s.update);
  const router = useRouter();
  const [f, setF] = useState({ caseNo: "", court: "Civil Court, Lahore", judge: "", category: "recovery" as LegalCase["category"], societyRole: "plaintiff" as LegalCase["societyRole"], opposingParty: "", lawyer: "Advocate Shazia Rafiq", filedOn: DEMO_TODAY, nextHearing: "", claimAmount: "", landId: "" });
  const [memberId, setMemberId] = useState<string>();
  const [e, setE] = useState<Record<string, string>>({});
  const member = data.members.find((m) => m.id === memberId);

  const save = () => {
    const err: Record<string, string> = {};
    if (!f.caseNo.trim()) err.caseNo = "Enter the court case number";
    const opp = f.opposingParty.trim() || member?.name || "";
    if (opp.length < 3) err.opp = "Name the other party";
    if (!f.court.trim()) err.court = "Required";
    setE(err);
    if (Object.keys(err).length) return;
    const links: EntityRef[] = [];
    if (memberId) links.push({ kind: "member", id: memberId });
    if (f.landId) links.push({ kind: "land", id: f.landId });
    const title = f.societyRole === "plaintiff" ? `${SOCIETY.name} vs ${opp}` : `${opp} vs ${SOCIETY.name}`;
    let id = "";
    update((d) => { id = createCase(d, { caseNo: f.caseNo, title, court: f.court, judge: f.judge || "—", category: f.category, societyRole: f.societyRole, opposingParty: opp, lawyer: f.lawyer, links, filedOn: f.filedOn, nextHearing: f.nextHearing || undefined, claimAmount: f.claimAmount ? Number(f.claimAmount) : undefined }).id; }, { action: "Created", entity: "case", entityId: "new", summary: `Case ${f.caseNo} — ${title}` });
    toast.success("Case added");
    router.push(`/legal/${id}`);
  };

  return (
    <>
      <PageHeader title="New case" actions={<><Button variant="outline" onClick={() => router.back()}>Cancel</Button><Button onClick={save}>Save case</Button></>} />
      <LegalTabs />
      <Panel className="max-w-3xl">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Case number" error={e.caseNo}><TextInput invalid={!!e.caseNo} placeholder="CS-1234/2026" value={f.caseNo} onChange={(x) => setF({ ...f, caseNo: x.target.value })} /></Field>
          <Field label="Type"><Select value={f.category} onChange={(v) => setF({ ...f, category: v as "other" })}>{Object.entries(CASE_CATEGORY).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
          <Field label="Society is"><Select value={f.societyRole} onChange={(v) => setF({ ...f, societyRole: v as "plaintiff" })}><option value="plaintiff">Plaintiff (we filed)</option><option value="defendant">Defendant (filed against us)</option></Select></Field>
          <Field label="Court" error={e.court}><TextInput invalid={!!e.court} value={f.court} onChange={(x) => setF({ ...f, court: x.target.value })} /></Field>
          <Field label="Linked member (optional)" className="sm:col-span-2"><MemberPicker value={memberId} onChange={setMemberId} /></Field>
          <Field label="Opposing party" error={e.opp} hint={member && !f.opposingParty ? `Defaults to ${member.name}` : undefined}><TextInput invalid={!!e.opp} value={f.opposingParty} onChange={(x) => setF({ ...f, opposingParty: x.target.value })} /></Field>
          <Field label="Linked land parcel (optional)"><Select value={f.landId} onChange={(v) => setF({ ...f, landId: v })}><option value="">None</option>{data.land.map((l) => <option key={l.id} value={l.id}>{l.code} · {l.mauza}, Khasra {l.khasraNo}</option>)}</Select></Field>
          <Field label="Judge"><TextInput value={f.judge} onChange={(x) => setF({ ...f, judge: x.target.value })} /></Field>
          <Field label="Our lawyer"><TextInput value={f.lawyer} onChange={(x) => setF({ ...f, lawyer: x.target.value })} /></Field>
          <Field label="Filed on"><TextInput type="date" value={f.filedOn} onChange={(x) => setF({ ...f, filedOn: x.target.value })} /></Field>
          <Field label="First hearing"><TextInput type="date" value={f.nextHearing} onChange={(x) => setF({ ...f, nextHearing: x.target.value })} /></Field>
          <Field label="Claim amount (Rs, optional)"><TextInput type="number" value={f.claimAmount} onChange={(x) => setF({ ...f, claimAmount: x.target.value })} /></Field>
        </div>
      </Panel>
    </>
  );
}
