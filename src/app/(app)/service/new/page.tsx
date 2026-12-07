"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useData, useStore } from "@/lib/store";
import { createServiceRequest } from "@/lib/actions";
import type { ServiceCategory, ServiceRequest } from "@/lib/types";
import { PageHeader, Panel } from "@/components/common";
import { Field, Select, TextInput } from "@/components/kit";
import { MemberPicker } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { CATEGORY, PRIORITY, SOURCE } from "../meta";

export default function NewServicePage() {
  const data = useData();
  const update = useStore((s) => s.update);
  const userId = useStore((s) => s.userId);
  const router = useRouter();
  const [memberId, setMemberId] = useState<string>();
  const [f, setF] = useState({ plotId: "", category: "plumbing" as ServiceCategory, priority: "medium" as ServiceRequest["priority"], source: "office" as ServiceRequest["source"], subject: "", description: "" });
  const [e, setE] = useState<Record<string, string>>({});
  useEffect(() => { const m = new URLSearchParams(window.location.search).get("member"); if (m) setMemberId(m); }, []);
  const plots = data.plots.filter((p) => p.memberId === memberId && p.status !== "reserved");
  useEffect(() => { setF((x) => ({ ...x, plotId: plots.find((p) => p.status === "possession")?.id ?? plots[0]?.id ?? "" })); }, [memberId]); // eslint-disable-line react-hooks/exhaustive-deps

  const save = () => {
    const err: Record<string, string> = {};
    if (!memberId) err.member = "Pick the resident";
    if (f.subject.trim().length < 5) err.subject = "Describe the problem in a few words";
    setE(err);
    if (Object.keys(err).length) return;
    let id = "";
    update((d) => { id = createServiceRequest(d, { memberId: memberId!, plotId: f.plotId || undefined, category: f.category, priority: f.priority, subject: f.subject, description: f.description, source: f.source }, userId).id; }, { action: "Created", entity: "service", entityId: "new", summary: `Complaint: ${f.subject}` });
    toast.success("Complaint registered", { description: "The resident gets an SMS with the ticket number." });
    router.push(`/service/${id}`);
  };

  return (
    <>
      <PageHeader title="New service request" actions={<><Button variant="outline" onClick={() => router.back()}>Cancel</Button><Button onClick={save}>Register complaint</Button></>} />
      <Panel className="max-w-3xl">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Resident" error={e.member} className="sm:col-span-2"><MemberPicker value={memberId} onChange={setMemberId} invalid={!!e.member} /></Field>
          <Field label="Plot / house"><Select value={f.plotId} onChange={(v) => setF({ ...f, plotId: v })}><option value="">Common area / not plot specific</option>{plots.map((p) => <option key={p.id} value={p.id}>{p.plotNo}</option>)}</Select></Field>
          <Field label="Category"><Select value={f.category} onChange={(v) => setF({ ...f, category: v as ServiceCategory })}>{Object.entries(CATEGORY).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</Select></Field>
          <Field label="Priority"><Select value={f.priority} onChange={(v) => setF({ ...f, priority: v as "low" })}>{Object.entries(PRIORITY).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</Select></Field>
          <Field label="Received via"><Select value={f.source} onChange={(v) => setF({ ...f, source: v as "office" })}>{Object.entries(SOURCE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
          <Field label="Subject" error={e.subject} className="sm:col-span-2"><TextInput invalid={!!e.subject} value={f.subject} placeholder="e.g. No water supply since morning" onChange={(x) => setF({ ...f, subject: x.target.value })} /></Field>
          <Field label="Details" className="sm:col-span-2"><Textarea value={f.description} onChange={(x) => setF({ ...f, description: x.target.value })} /></Field>
        </div>
      </Panel>
    </>
  );
}
