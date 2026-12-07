"use client";

import { useState } from "react";
import { toast } from "sonner";
import { useData, useStore } from "@/lib/store";
import type { ChargeRate, PenaltyRule, PlotSize } from "@/lib/types";
import { PageHeader, Panel } from "@/components/common";
import { Field, TextInput } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { BillingTabs } from "../tabs";

const SIZES: PlotSize[] = ["5 Marla", "10 Marla", "1 Kanal", "2 Kanal", "4 Marla Commercial", "8 Marla Commercial"];

export default function SetupPage() {
  const data = useData();
  const update = useStore((s) => s.update);
  const [rates, setRates] = useState<ChargeRate[]>(() => structuredClone(data.chargeRates));
  const [rule, setRule] = useState<PenaltyRule>(() => ({ ...data.penaltyRule }));
  const dirty = JSON.stringify(rates) !== JSON.stringify(data.chargeRates) || JSON.stringify(rule) !== JSON.stringify(data.penaltyRule);

  const save = () => {
    update((d) => { d.chargeRates = rates; d.penaltyRule = rule; }, { action: "Updated", entity: "bill", entityId: "rates", summary: "Charge rates and penalty rule updated", oldValue: JSON.stringify(data.penaltyRule), newValue: JSON.stringify(rule) });
    toast.success("Rates saved", { description: "They apply from the next billing run." });
  };
  const setRate = (i: number, size: PlotSize, v: string) => setRates(rates.map((r, k) => (k === i ? { ...r, bySize: { ...r.bySize, [size]: Number(v) } } : r)));

  return (
    <>
      <PageHeader title="Billing & Recovery" description="Monthly rates per plot size, and the late payment rule." actions={<><Button variant="outline" disabled={!dirty} onClick={() => { setRates(structuredClone(data.chargeRates)); setRule({ ...data.penaltyRule }); }}>Discard</Button><Button disabled={!dirty} onClick={save}>Save changes</Button></>} />
      <BillingTabs />
      <div className="space-y-4">
        <Panel title="Charge rates (Rs per month)" bodyClassName="p-0 overflow-x-auto">
          <table className="w-full text-[13px]">
            <thead className="bg-muted/40 text-xs text-muted-foreground"><tr><th className="px-5 py-2 text-left font-medium">Charge</th>{SIZES.map((s) => <th key={s} className="px-2 py-2 text-right font-medium">{s}</th>)}</tr></thead>
            <tbody className="divide-y">
              {rates.map((r, i) => (
                <tr key={r.head}>
                  <td className="px-5 py-2 font-medium">{r.label}{r.head === "water" && <div className="text-xs font-normal text-muted-foreground">Occupied houses only</div>}</td>
                  {r.perUnit !== undefined ? (
                    <td colSpan={SIZES.length} className="px-2 py-2"><div className="flex items-center justify-end gap-2 text-muted-foreground">Metered, Rs per unit <TextInput type="number" className="w-24 text-right" value={r.perUnit} onChange={(e) => setRates(rates.map((x, k) => (k === i ? { ...x, perUnit: Number(e.target.value) } : x)))} /></div></td>
                  ) : SIZES.map((s) => <td key={s} className="px-2 py-2"><TextInput type="number" className="w-24 text-right" value={r.bySize[s] ?? 0} onChange={(e) => setRate(i, s, e.target.value)} /></td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>
        <Panel title="Late payment rule">
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Grace days after due date"><TextInput type="number" min={0} value={rule.graceDays} onChange={(e) => setRule({ ...rule, graceDays: Number(e.target.value) })} /></Field>
            <Field label="Late charge (% of bill)"><TextInput type="number" min={0} value={rule.latePct} onChange={(e) => setRule({ ...rule, latePct: Number(e.target.value) })} /></Field>
            <Field label="Disconnect after (months unpaid)"><TextInput type="number" min={1} value={rule.disconnectAfterMonths} onChange={(e) => setRule({ ...rule, disconnectAfterMonths: Number(e.target.value) })} /></Field>
          </div>
          <p className="mt-3 text-xs text-muted-foreground">Plot instalments have their own surcharge, set per payment plan.</p>
        </Panel>
      </div>
    </>
  );
}
