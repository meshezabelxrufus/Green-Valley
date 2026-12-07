"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Plus, Trash2 } from "lucide-react";
import { useStore } from "@/lib/store";
import { pkr, totalKanal } from "@/lib/format";
import { createLand } from "@/lib/actions";
import { CNIC_RE, PHONE_RE } from "@/lib/validate";
import type { LandOwner } from "@/lib/types";
import { PageHeader, Panel } from "@/components/common";
import { Field, TextInput } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { LandTabs } from "../tabs";

export default function NewLandPage() {
  const update = useStore((s) => s.update);
  const userId = useStore((s) => s.userId);
  const router = useRouter();
  const [f, setF] = useState({ mauza: "", khasraNo: "", khewatNo: "", khatoniNo: "", areaKanal: "", areaMarla: "0", pricePerKanal: "4500000" });
  const [owners, setOwners] = useState<LandOwner[]>([{ name: "", fatherName: "", cnic: "", phone: "", sharePct: 100 }]);
  const [e, setE] = useState<Record<string, string>>({});
  const kanal = totalKanal(Number(f.areaKanal || 0), Number(f.areaMarla || 0));
  const total = Math.round((kanal * Number(f.pricePerKanal || 0)) / 1000) * 1000;
  const setOwner = (i: number, p: Partial<LandOwner>) => setOwners(owners.map((o, k) => (k === i ? { ...o, ...p } : o)));

  const save = () => {
    const err: Record<string, string> = {};
    if (f.mauza.trim().length < 3) err.mauza = "Enter the revenue village";
    if (!f.khasraNo.trim()) err.khasraNo = "Required";
    if (!f.khewatNo.trim()) err.khewatNo = "Required";
    if (!(Number(f.areaKanal) > 0)) err.areaKanal = "Enter the area";
    if (Number(f.areaMarla) < 0 || Number(f.areaMarla) > 19) err.areaMarla = "0 to 19";
    if (!(Number(f.pricePerKanal) > 0)) err.pricePerKanal = "Enter the price";
    owners.forEach((o, i) => {
      if (o.name.trim().length < 3) err[`o${i}name`] = "Required";
      if (!CNIC_RE.test(o.cnic)) err[`o${i}cnic`] = "35202-1234567-1";
      if (o.phone && !PHONE_RE.test(o.phone)) err[`o${i}phone`] = "0300-1234567";
    });
    if (owners.reduce((s, o) => s + Number(o.sharePct), 0) !== 100) err.share = "Owner shares must add up to 100%";
    setE(err);
    if (Object.keys(err).length) { toast.error("Please fix the highlighted fields"); return; }
    let id = "";
    update((d) => { id = createLand(d, { mauza: f.mauza, khasraNo: f.khasraNo, khewatNo: f.khewatNo, khatoniNo: f.khatoniNo || "—", areaKanal: Number(f.areaKanal), areaMarla: Number(f.areaMarla), pricePerKanal: Number(f.pricePerKanal), owners: owners.map((o) => ({ ...o, sharePct: Number(o.sharePct) })) }, userId).id; }, { action: "Created", entity: "land", entityId: "new", summary: `Parcel Khasra ${f.khasraNo}, ${f.mauza} added` });
    toast.success("Parcel added to the pipeline");
    router.push(`/land/${id}`);
  };

  return (
    <>
      <PageHeader title="Add land parcel" description="Start a parcel in Negotiation. The agreement, Fard and payments follow from its file." actions={<><Button variant="outline" onClick={() => router.back()}>Cancel</Button><Button onClick={save}>Save parcel</Button></>} />
      <LandTabs />
      <div className="grid gap-4 xl:grid-cols-[1fr_320px]">
        <div className="space-y-4">
          <Panel title="Revenue record">
            <div className="grid gap-3 sm:grid-cols-4">
              <Field label="Mauza" error={e.mauza} className="sm:col-span-2"><TextInput invalid={!!e.mauza} value={f.mauza} placeholder="e.g. Pajian" onChange={(x) => setF({ ...f, mauza: x.target.value })} /></Field>
              <Field label="Khasra no." error={e.khasraNo}><TextInput invalid={!!e.khasraNo} value={f.khasraNo} placeholder="1234/56" onChange={(x) => setF({ ...f, khasraNo: x.target.value })} /></Field>
              <Field label="Khewat no." error={e.khewatNo}><TextInput invalid={!!e.khewatNo} value={f.khewatNo} onChange={(x) => setF({ ...f, khewatNo: x.target.value })} /></Field>
              <Field label="Khatoni no."><TextInput value={f.khatoniNo} onChange={(x) => setF({ ...f, khatoniNo: x.target.value })} /></Field>
              <Field label="Area (Kanal)" error={e.areaKanal}><TextInput type="number" min={0} invalid={!!e.areaKanal} value={f.areaKanal} onChange={(x) => setF({ ...f, areaKanal: x.target.value })} /></Field>
              <Field label="+ Marla" error={e.areaMarla}><TextInput type="number" min={0} max={19} invalid={!!e.areaMarla} value={f.areaMarla} onChange={(x) => setF({ ...f, areaMarla: x.target.value })} /></Field>
              <Field label="Price per Kanal (Rs)" error={e.pricePerKanal}><TextInput type="number" invalid={!!e.pricePerKanal} value={f.pricePerKanal} onChange={(x) => setF({ ...f, pricePerKanal: x.target.value })} /></Field>
            </div>
          </Panel>
          <Panel title="Owners" description={e.share ?? "As named in the Fard. Shares must total 100%."} action={<Button size="sm" variant="outline" onClick={() => setOwners([...owners, { name: "", fatherName: "", cnic: "", phone: "", sharePct: 0 }])}><Plus /> Add owner</Button>}>
            <div className="space-y-3">
              {owners.map((o, i) => (
                <div key={i} className="grid items-end gap-2 sm:grid-cols-[1fr_1fr_160px_130px_80px_auto]">
                  <Field label="Name" error={e[`o${i}name`]}><TextInput invalid={!!e[`o${i}name`]} value={o.name} onChange={(x) => setOwner(i, { name: x.target.value })} /></Field>
                  <Field label="Father name"><TextInput value={o.fatherName} onChange={(x) => setOwner(i, { fatherName: x.target.value })} /></Field>
                  <Field label="CNIC" error={e[`o${i}cnic`]}><TextInput invalid={!!e[`o${i}cnic`]} value={o.cnic} onChange={(x) => setOwner(i, { cnic: x.target.value })} /></Field>
                  <Field label="Mobile" error={e[`o${i}phone`]}><TextInput invalid={!!e[`o${i}phone`]} value={o.phone} onChange={(x) => setOwner(i, { phone: x.target.value })} /></Field>
                  <Field label="Share %"><TextInput type="number" value={o.sharePct} onChange={(x) => setOwner(i, { sharePct: Number(x.target.value) })} /></Field>
                  <Button variant="ghost" size="icon" aria-label="Remove owner" disabled={owners.length < 2} onClick={() => setOwners(owners.filter((_, k) => k !== i))}><Trash2 /></Button>
                </div>
              ))}
            </div>
          </Panel>
        </div>
        <Panel title="Deal size">
          <div className="space-y-2 text-sm">
            <div className="flex justify-between"><span className="text-muted-foreground">Area</span><span className="tnum">{kanal.toFixed(2)} Kanal</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Rate</span><span className="tnum">{pkr(Number(f.pricePerKanal || 0))}</span></div>
            <div className="flex justify-between border-t pt-2 text-base font-semibold"><span>Total</span><span className="tnum">{pkr(total)}</span></div>
            <p className="pt-2 text-xs text-muted-foreground">On signing, 20% is due as advance and the rest in 4 instalments every 2 months.</p>
          </div>
        </Panel>
      </div>
    </>
  );
}
