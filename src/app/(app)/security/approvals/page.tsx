"use client";

import { toast } from "sonner";
import { useData, useStore } from "@/lib/store";
import { pkr } from "@/lib/format";
import { PageHeader, Panel, StatusBadge } from "@/components/common";
import { StepTrail, ApprovalActions } from "@/components/shared";
import { Select, TextInput } from "@/components/kit";
import { SecurityTabs } from "../tabs";

const LEVELS = { 1: "Maker → Approver", 2: "Maker → Checker → Approver", 3: "Maker → Checker → Approver → GM" } as const;

export default function ApprovalRulesPage() {
  const data = useData();
  const update = useStore((s) => s.update);
  const set = (type: string, patch: object, summary: string) => {
    update((d) => { Object.assign(d.approvalRules.find((r) => r.type === type)!, patch); }, { action: "Updated", entity: "user", entityId: type, summary });
    toast.success("Approval rule saved", { description: "Applies to new requests." });
  };
  const pending = data.approvals.filter((a) => a.status === "pending");

  return (
    <>
      <PageHeader title="Users & Security" description="Which actions need sign-off, and by how many people." />
      <SecurityTabs />
      <div className="space-y-4">
        <Panel title="Rules" bodyClassName="p-0">
          <table className="w-full text-[13px]">
            <thead className="bg-muted/40 text-xs text-muted-foreground"><tr><th className="px-5 py-2 text-left font-medium">Action</th><th className="px-3 py-2 text-left font-medium">Chain</th><th className="px-5 py-2 text-left font-medium">Only above (Rs)</th></tr></thead>
            <tbody className="divide-y">
              {data.approvalRules.map((r) => (
                <tr key={r.type}>
                  <td className="px-5 py-2 font-medium">{r.label}</td>
                  <td className="px-3 py-2"><Select className="max-w-72" value={String(r.levels)} onChange={(v) => set(r.type, { levels: Number(v) }, `${r.label}: ${LEVELS[Number(v) as 1]}`)}>{Object.entries(LEVELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></td>
                  <td className="px-5 py-2">{r.thresholdAmount !== undefined ? <div className="flex items-center gap-2"><TextInput type="number" className="w-36" defaultValue={r.thresholdAmount} onBlur={(e) => Number(e.target.value) !== r.thresholdAmount && set(r.type, { thresholdAmount: Number(e.target.value) }, `${r.label} threshold → ${pkr(Number(e.target.value))}`)} /><span className="text-xs text-muted-foreground">{pkr(r.thresholdAmount)}</span></div> : <span className="text-muted-foreground">Always</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>
        <Panel title="Waiting for approval" description={`${pending.length} requests`} bodyClassName="p-0">
          <ul className="divide-y">
            {pending.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-[13px]">
                <div><div className="font-medium">{a.title}</div><div className="mt-1 flex items-center gap-2"><StatusBadge tone="neutral">{a.type.replace("_", " ")}</StatusBadge>{a.amount ? <span className="tnum text-muted-foreground">{pkr(a.amount)}</span> : null}<StepTrail a={a} /></div></div>
                <ApprovalActions a={a} />
              </li>
            ))}
            {pending.length === 0 && <li className="px-5 py-6 text-center text-sm text-muted-foreground">Nothing is waiting.</li>}
          </ul>
        </Panel>
      </div>
    </>
  );
}
