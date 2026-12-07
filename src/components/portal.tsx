"use client";

import { useState } from "react";
import { CheckCircle2, Copy, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { pkr } from "@/lib/format";
import { psid } from "@/lib/portal";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

/**
 * Online payment, demo style: residents get a 1Bill / Raast reference to pay from their own banking app.
 * No card or account details are ever entered here. "Confirm payment" stands in for the bank's callback.
 */
export function PortalPayDialog({ open, onOpenChange, title, amount, reference, onPaid }: { open: boolean; onOpenChange: (o: boolean) => void; title: string; amount: number; reference: string; onPaid: (ref: string) => string }) {
  const [stage, setStage] = useState<"ref" | "wait" | "done">("ref");
  const [receipt, setReceipt] = useState("");
  const id = psid(reference);
  const close = (o: boolean) => { onOpenChange(o); if (!o) setTimeout(() => setStage("ref"), 200); };
  const confirm = () => {
    setStage("wait");
    setTimeout(() => { setReceipt(onPaid(id)); setStage("done"); }, 1200);
  };

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader><DialogTitle>{stage === "done" ? "Payment received" : `Pay ${pkr(amount)}`}</DialogTitle><DialogDescription>{title}</DialogDescription></DialogHeader>
        {stage === "done" ? (
          <div className="py-4 text-center"><CheckCircle2 className="mx-auto mb-2 size-12 text-emerald-600" /><div className="text-sm">Receipt <b>{receipt}</b> has been issued and your account is updated.</div></div>
        ) : (
          <div className="space-y-4">
            <div className="rounded-xl border bg-muted/40 p-4 text-center">
              <div className="text-xs uppercase tracking-wide text-muted-foreground">1Bill / Raast reference (PSID)</div>
              <div className="tnum mt-1 flex items-center justify-center gap-2 font-mono text-xl font-semibold">{id}<button aria-label="Copy reference" onClick={() => { void navigator.clipboard?.writeText(id); toast.success("Reference copied"); }}><Copy className="size-4 text-muted-foreground" /></button></div>
              <div className="mt-1 text-sm">Amount <b className="tnum">{pkr(amount)}</b></div>
            </div>
            <ol className="list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
              <li>Open your bank or wallet app (HBL, Meezan, JazzCash, Easypaisa…).</li>
              <li>Choose <b className="text-foreground">Bill payment → 1Bill Invoice</b> and enter the reference.</li>
              <li>Your account updates within minutes of payment.</li>
            </ol>
            <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">Demo: no real payment is made. Press the button below to simulate the bank confirming it.</p>
          </div>
        )}
        <DialogFooter>
          {stage === "done" ? <Button onClick={() => close(false)}>Done</Button> : <>
            <Button variant="outline" onClick={() => close(false)}>Pay later</Button>
            <Button onClick={confirm} disabled={stage === "wait"} className={cn(stage === "wait" && "gap-2")}>{stage === "wait" ? <><Loader2 className="animate-spin" /> Waiting for bank…</> : "Simulate bank confirmation"}</Button>
          </>}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function PortalCard({ title, action, children, className }: { title?: React.ReactNode; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("rounded-2xl border bg-card p-4 sm:p-5", className)}>
      {(title || action) && <div className="mb-3 flex items-center justify-between gap-2"><h2 className="text-sm font-semibold">{title}</h2>{action}</div>}
      {children}
    </section>
  );
}
