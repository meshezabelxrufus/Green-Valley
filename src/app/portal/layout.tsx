"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { FileText, Home, LogOut, MessageSquareWarning, Receipt, ScrollText, Wallet } from "lucide-react";
import { useStore } from "@/lib/store";
import { usePortal } from "@/lib/portal";
import { SOCIETY } from "@/lib/config";
import { LogoMark } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/portal", label: "Home", icon: Home, exact: true },
  { href: "/portal/payments", label: "Instalments", icon: Wallet },
  { href: "/portal/bills", label: "Bills", icon: Receipt },
  { href: "/portal/statement", label: "Statement", icon: ScrollText },
  { href: "/portal/complaints", label: "Complaints", icon: MessageSquareWarning },
  { href: "/portal/documents", label: "Documents", icon: FileText },
];

export default function PortalLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const status = useStore((s) => s.status);
  const data = useStore((s) => s.data);
  const { memberId, ready, load, signOut } = usePortal();
  useEffect(() => { load(); }, [load]);
  const isLogin = pathname === "/portal/login";
  const member = data?.members.find((m) => m.id === memberId);

  useEffect(() => {
    if (ready && status === "ready" && !isLogin && !member) router.replace("/portal/login");
  }, [ready, status, isLogin, member, router]);

  if (isLogin) return <>{children}</>;
  if (status !== "ready" || !ready || !member) {
    return <div className="mx-auto max-w-5xl space-y-4 p-6"><Skeleton className="h-14 w-full" /><Skeleton className="h-40 w-full" /><Skeleton className="h-64 w-full" /></div>;
  }

  return (
    <div className="min-h-dvh bg-muted/30 pb-20 md:pb-8">
      <header className="sticky top-0 z-30 border-b bg-[var(--sidebar)] text-[var(--sidebar-foreground)]">
        <div className="mx-auto flex h-14 max-w-5xl items-center gap-3 px-4">
          <LogoMark className="size-8" />
          <div className="leading-tight">
            <div className="text-sm font-semibold">{SOCIETY.shortName} Resident Portal</div>
            <div className="text-[11px] opacity-70">{member.name} · {member.membershipNo}</div>
          </div>
          <Button variant="ghost" size="sm" className="ml-auto text-inherit hover:bg-white/10 hover:text-inherit" onClick={() => { signOut(); router.push("/portal/login"); }}><LogOut /> <span className="hidden sm:inline">Sign out</span></Button>
        </div>
        <nav className="mx-auto hidden max-w-5xl gap-1 px-3 md:flex">
          {NAV.map((n) => {
            const active = n.exact ? pathname === n.href : pathname.startsWith(n.href);
            return <Link key={n.href} href={n.href} className={cn("relative px-3 py-2.5 text-sm transition-opacity", active ? "font-medium after:absolute after:inset-x-2 after:bottom-0 after:h-0.5 after:rounded-full after:bg-current" : "opacity-70 hover:opacity-100")}>{n.label}</Link>;
          })}
        </nav>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-6">{children}</main>
      <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-6 border-t bg-card md:hidden">
        {NAV.map((n) => {
          const active = n.exact ? pathname === n.href : pathname.startsWith(n.href);
          return <Link key={n.href} href={n.href} className={cn("flex flex-col items-center gap-0.5 py-2 text-[10px]", active ? "font-medium text-primary" : "text-muted-foreground")}><n.icon className="size-5" />{n.label}</Link>;
        })}
      </nav>
    </div>
  );
}
