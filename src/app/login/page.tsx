"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Eye, EyeOff, Loader2, ShieldCheck } from "lucide-react";
import { useStore } from "@/lib/store";
import { ROLE_LABEL } from "@/lib/nav";
import { SOCIETY } from "@/lib/config";
import type { RoleId } from "@/lib/types";
import { LogoMark } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SERIES } from "@/lib/status";

const ROLES: RoleId[] = ["super_admin", "land_officer", "sales_officer", "accountant", "legal_officer", "front_desk"];

/** Decorative block plan for the login panel. */
function PlanArt() {
  const cells = Array.from({ length: 12 * 8 }, (_, i) => i);
  const pick = (i: number) => {
    const v = (i * 37 + 11) % 23;
    return v < 3 ? 0 : v < 4 ? 1 : v < 11 ? 2 : v < 17 ? 3 : 4;
  };
  return (
    <div className="grid grid-cols-12 gap-[3px] opacity-90">
      {cells.map((i) => (
        <div
          key={i}
          className="aspect-square rounded-[3px]"
          style={{ background: SERIES.dark[pick(i)], opacity: 0.35 + ((i * 13) % 7) / 12, gridColumn: i % 12 === 5 ? undefined : undefined }}
        />
      ))}
    </div>
  );
}

export default function LoginPage() {
  const router = useRouter();
  const login = useStore((s) => s.login);
  const status = useStore((s) => s.status);
  const loggedIn = useStore((s) => s.loggedIn);
  const [username, setUsername] = useState("admin");
  const [password, setPassword] = useState("demo1234");
  const [role, setRole] = useState<RoleId>("super_admin");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (status === "ready" && loggedIn) router.replace("/dashboard");
  }, [status, loggedIn, router]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setTimeout(() => {
      login(role);
      router.push("/dashboard");
    }, 450);
  };

  return (
    <div className="grid min-h-screen lg:grid-cols-[1.1fr_1fr]">
      <div className="relative hidden flex-col justify-between overflow-hidden bg-sidebar p-12 text-sidebar-foreground lg:flex" style={{ ["--logo-ink" as string]: "var(--sidebar)" }}>
        <div className="flex items-center gap-3">
          <LogoMark className="size-10 text-sidebar-primary" />
          <div>
            <div className="text-lg font-semibold text-sidebar-accent-foreground">{SOCIETY.name}</div>
            <div className="text-xs text-sidebar-foreground/60">{SOCIETY.approvalAuthority}</div>
          </div>
        </div>
        <div className="max-w-md">
          <PlanArt />
          <h1 className="mt-10 text-[2rem] font-semibold leading-tight tracking-tight text-sidebar-accent-foreground">
            Land, plots, members and money, in one place.
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-sidebar-foreground/70">
            From the first Fard to the monthly maintenance bill, every office in the society works from the same record.
          </p>
        </div>
        <div className="text-xs text-sidebar-foreground/45">{SOCIETY.address}</div>
      </div>

      <div className="flex items-center justify-center p-6">
        <form onSubmit={submit} className="w-full max-w-sm space-y-5">
          <div className="flex items-center gap-2.5 lg:hidden">
            <LogoMark className="text-primary" />
            <span className="font-semibold">{SOCIETY.name}</span>
          </div>
          <div>
            <h2 className="text-2xl font-semibold tracking-tight">Sign in</h2>
            <p className="mt-1 text-sm text-muted-foreground">Office staff portal</p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="u">Username</Label>
            <Input id="u" value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" className="h-10" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="p">Password</Label>
            <div className="relative">
              <Input id="p" type={show ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" className="h-10 pr-10" />
              <button type="button" onClick={() => setShow((s) => !s)} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" aria-label={show ? "Hide password" : "Show password"}>
                {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Sign in as (demo)</Label>
            <div className="grid grid-cols-2 gap-1.5">
              {ROLES.map((r) => (
                <button
                  type="button"
                  key={r}
                  onClick={() => setRole(r)}
                  className={`rounded-lg border px-2.5 py-2 text-left text-xs transition-colors ${role === r ? "border-primary bg-secondary font-medium text-secondary-foreground" : "hover:bg-muted"}`}
                >
                  {ROLE_LABEL[r]}
                </button>
              ))}
            </div>
          </div>
          <Button type="submit" className="h-10 w-full" disabled={busy || status !== "ready"}>
            {busy || status !== "ready" ? <Loader2 className="animate-spin" /> : null}
            {status !== "ready" ? "Preparing demo data…" : "Sign in"}
          </Button>
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <ShieldCheck className="size-3.5" /> Demo mode: any username and password works.
          </p>
          <p className="border-t pt-4 text-center text-sm text-muted-foreground">
            Are you a resident? <Link href="/portal/login" className="font-medium text-primary hover:underline">Open the resident portal</Link>
          </p>
        </form>
      </div>
    </div>
  );
}
