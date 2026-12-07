"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { ArrowRight } from "lucide-react";
import { useStore } from "@/lib/store";
import { usePortal } from "@/lib/portal";
import { SOCIETY } from "@/lib/config";
import { bookingSummary } from "@/lib/selectors";
import { LogoMark } from "@/components/brand";
import { Field, TextInput } from "@/components/kit";
import { Button } from "@/components/ui/button";

export default function PortalLogin() {
  const router = useRouter();
  const data = useStore((s) => s.data);
  const signIn = usePortal((s) => s.signIn);
  const [id, setId] = useState("");
  const [pin, setPin] = useState("");
  const [err, setErr] = useState("");

  // A few residents that show the portal well: a house owner, one with dues, a new allottee.
  const demo = useMemo(() => {
    if (!data) return [];
    const used = new Set<string>();
    const nPlots = (id: string) => data.plots.filter((p) => p.memberId === id && p.status !== "reserved").length;
    const pick = (test: (m: import("@/lib/types").Member) => boolean) => {
      const m = data.members.find((x) => !used.has(x.id) && x.status === "active" && nPlots(x.id) >= 1 && nPlots(x.id) <= 2 && test(x));
      if (m) used.add(m.id);
      return m;
    };
    const active = (id: string) => data.bookings.filter((b) => b.memberId === id && b.status === "active");
    const withPossession = pick((m) => data.plots.some((p) => p.memberId === m.id && p.occupied) && data.bills.some((b) => b.memberId === m.id && b.status !== "paid"));
    const withDues = pick((m) => active(m.id).some((b) => bookingSummary(b).overdue > 0));
    const clean = pick((m) => m.kyc.status === "verified" && active(m.id).length > 0 && active(m.id).every((b) => bookingSummary(b).overdue === 0));
    return [
      withPossession && { m: withPossession, note: "Lives in the society, has a bill due" },
      withDues && { m: withDues, note: "Plot buyer with overdue instalments" },
      clean && { m: clean, note: "Plot buyer, payments up to date" },
    ].filter(Boolean) as { m: NonNullable<typeof withPossession>; note: string }[];
  }, [data]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!data) return;
    const q = id.trim().toUpperCase();
    const m = data.members.find((x) => x.membershipNo.toUpperCase() === q || x.cnic === id.trim());
    if (!m) return setErr("No member found with that membership number or CNIC.");
    if (m.portalPin !== pin) return setErr("Wrong PIN. In this demo every resident's PIN is 1234.");
    if (m.status === "blacklisted") return setErr("Portal access is suspended. Please contact the society office.");
    signIn(m.id);
    router.push("/portal");
  };

  return (
    <div className="flex min-h-dvh items-center justify-center bg-[var(--sidebar)] p-4">
      <div className="w-full max-w-md rounded-2xl bg-card p-6 shadow-xl sm:p-8">
        <div className="mb-6 flex items-center gap-3"><LogoMark className="size-10" /><div><div className="font-semibold">{SOCIETY.name}</div><div className="text-sm text-muted-foreground">Resident portal</div></div></div>
        <h1 className="text-xl font-semibold">Sign in to your account</h1>
        <p className="mt-1 text-sm text-muted-foreground">See your plot payments, pay bills and register complaints.</p>
        <form onSubmit={submit} className="mt-5 space-y-3">
          <Field label="Membership no. or CNIC"><TextInput value={id} placeholder="GV-1042 or 35202-1234567-1" onChange={(e) => { setId(e.target.value); setErr(""); }} /></Field>
          <Field label="PIN"><TextInput type="password" inputMode="numeric" maxLength={6} value={pin} onChange={(e) => { setPin(e.target.value); setErr(""); }} /></Field>
          {err && <p className="text-sm text-red-600 dark:text-red-400">{err}</p>}
          <Button type="submit" className="w-full" disabled={!data}>Sign in</Button>
        </form>
        {demo.length > 0 && (
          <div className="mt-6 border-t pt-4">
            <div className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">Demo residents</div>
            <div className="space-y-1.5">
              {demo.map(({ m, note }) => (
                <button key={m.id} onClick={() => { setId(m.membershipNo); setPin("1234"); setErr(""); }} className="flex w-full items-center justify-between rounded-lg border px-3 py-2 text-left text-sm hover:bg-muted">
                  <span><span className="font-medium">{m.name}</span> <span className="text-muted-foreground">· {m.membershipNo}</span><span className="block text-xs text-muted-foreground">{note}</span></span>
                  <ArrowRight className="size-4 text-muted-foreground" />
                </button>
              ))}
            </div>
          </div>
        )}
        <p className="mt-5 text-center text-xs text-muted-foreground">Society staff? <Link href="/login" className="text-primary hover:underline">Staff sign-in</Link></p>
      </div>
    </div>
  );
}
