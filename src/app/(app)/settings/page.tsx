"use client";

import { useState } from "react";
import { useTheme } from "next-themes";
import { toast } from "sonner";
import { RotateCcw } from "lucide-react";
import { useData, useStore } from "@/lib/store";
import { DEMO_TODAY, RANDOM_SEED, SOCIETY } from "@/lib/config";
import { fmtDate } from "@/lib/format";
import { ROLE_LABEL } from "@/lib/nav";
import { PageHeader, Panel } from "@/components/common";
import { KeyValues } from "@/components/kit";
import { ConfirmDialog } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export default function SettingsPage() {
  const data = useData();
  const reset = useStore((s) => s.reset);
  const userId = useStore((s) => s.userId);
  const roleId = useStore((s) => s.roleId);
  const { theme, setTheme } = useTheme();
  const [confirm, setConfirm] = useState(false);
  const u = data.users.find((x) => x.id === userId);

  return (
    <>
      <PageHeader title="Settings" description="Your profile, the society's details and demo controls." />
      <div className="grid gap-4 xl:grid-cols-2">
        <Panel title="Your profile">
          {u && <KeyValues cols={2} items={[["Name", u.name], ["Role", ROLE_LABEL[roleId]], ["Username", u.username], ["Email", u.email], ["Mobile", u.phone]]} />}
          <div className="mt-4">
            <div className="mb-1.5 text-xs text-muted-foreground">Theme</div>
            <div className="flex w-fit gap-1 rounded-lg bg-muted p-1">{["light", "dark", "system"].map((t) => <button key={t} onClick={() => setTheme(t)} className={cn("rounded-md px-3 py-1 text-sm capitalize", theme === t ? "bg-card font-medium shadow-sm" : "text-muted-foreground")}>{t}</button>)}</div>
          </div>
        </Panel>
        <Panel title="Society">
          <KeyValues cols={2} items={[["Name", SOCIETY.name], ["Code", SOCIETY.code], ["Address", SOCIETY.address], ["Phone", SOCIETY.phone], ["Email", SOCIETY.email], ["NTN", SOCIETY.ntn], ["Approval", SOCIETY.approvalAuthority], ["Website", SOCIETY.website]]} />
          <p className="mt-3 text-xs text-muted-foreground">Set in one config file (src/lib/config.ts) so the demo can be rebranded for any society.</p>
        </Panel>
        <Panel title="Demo data" className="xl:col-span-2">
          <div className="flex flex-wrap items-center gap-6">
            <div className="flex-1 text-sm text-muted-foreground">
              Everything you change is saved in this browser. Reset puts back the original data: {data.members.length} members, {data.plots.length} plots, {data.land.length} land parcels and {data.vouchers.length.toLocaleString("en-PK")} vouchers, as of {fmtDate(DEMO_TODAY)} (seed {RANDOM_SEED}).
            </div>
            <Button variant="destructive" onClick={() => setConfirm(true)}><RotateCcw /> Reset demo data</Button>
          </div>
        </Panel>
      </div>
      <ConfirmDialog open={confirm} onOpenChange={setConfirm} destructive title="Reset all demo data?" body="Every booking, payment, approval and edit made in this browser is discarded and the original seeded data comes back." confirmLabel="Reset" onConfirm={async () => { await reset(); toast.success("Demo data reset"); }} />
    </>
  );
}
