"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useTheme } from "next-themes";
import { Bell, ChevronDown, LogOut, Menu, Moon, Sun, UserRound, Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { NAV, ROLE_LABEL, can } from "@/lib/nav";
import { useData, useStore } from "@/lib/store";
import type { DemoData, RoleId } from "@/lib/types";
import { fmtDateTime } from "@/lib/format";
import { SOCIETY } from "@/lib/config";
import { LogoMark } from "@/components/brand";
import { GlobalSearch } from "./global-search";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";

const ROLE_ORDER: RoleId[] = ["super_admin", "land_officer", "sales_officer", "accountant", "legal_officer", "front_desk"];

function SidebarNav({ onNavigate }: { onNavigate?: () => void }) {
  const data = useData();
  const roleId = useStore((s) => s.roleId);
  const pathname = usePathname();
  const pending = data.approvals.filter((a) => a.status === "pending").length;
  return (
    <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
      {NAV.map((sec) => {
        const items = sec.items.filter((i) => can(data, roleId, i.module));
        if (!items.length) return null;
        return (
          <div key={sec.section}>
            <div className="px-2.5 pb-1.5 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-sidebar-foreground/45">{sec.section}</div>
            <ul className="space-y-0.5">
              {items.map((i) => {
                const active = pathname === i.href || pathname.startsWith(i.href + "/");
                return (
                  <li key={i.href}>
                    <Link
                      href={i.href}
                      onClick={onNavigate}
                      className={cn(
                        "group flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13.5px] transition-colors",
                        active ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground" : "text-sidebar-foreground/80 hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground",
                      )}
                    >
                      <i.icon className={cn("size-[17px] shrink-0", active ? "text-sidebar-primary" : "text-sidebar-foreground/55 group-hover:text-sidebar-foreground/80")} />
                      <span className="flex-1">{i.label}</span>
                      {i.href === "/dashboard" && pending > 0 && roleId === "super_admin" && (
                        <span className="rounded-full bg-sidebar-primary px-1.5 text-[10.5px] font-semibold text-sidebar-primary-foreground">{pending}</span>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </nav>
  );
}

function SidebarBody({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <div className="flex h-full flex-col bg-sidebar text-sidebar-foreground">
      <Link href="/dashboard" onClick={onNavigate} className="flex items-center gap-2.5 px-5 pb-3 pt-5" style={{ ["--logo-ink" as string]: "var(--sidebar)" }}>
        <LogoMark className="text-sidebar-primary" />
        <div className="leading-tight">
          <div className="text-[14.5px] font-semibold tracking-tight text-sidebar-accent-foreground">{SOCIETY.shortName}</div>
          <div className="text-[11px] text-sidebar-foreground/55">Housing Society ERP</div>
        </div>
      </Link>
      <SidebarNav onNavigate={onNavigate} />
      <div className="border-t border-sidebar-border px-5 py-3 text-[11px] leading-relaxed text-sidebar-foreground/45">
        {SOCIETY.approvalAuthority}
        <br />
        Demo build · data is fictional
      </div>
    </div>
  );
}

const SEGMENT_LABEL: Record<string, string> = {
  dashboard: "Dashboard", land: "Land", plots: "Plots & Sales", members: "Members", accounts: "Accounts", billing: "Billing & Recovery",
  service: "Service Requests", legal: "Legal", documents: "Documents", security: "Users & Security", settings: "Settings",
  vouchers: "Vouchers", map: "Map", book: "New booking", reports: "Reports", ballot: "Balloting", transfers: "Transfers", new: "New",
};

function resolveLabel(data: DemoData, seg: string): string {
  if (SEGMENT_LABEL[seg]) return SEGMENT_LABEL[seg];
  return (
    data.members.find((m) => m.id === seg)?.name ??
    (data.plots.find((p) => p.id === seg) && `Plot ${data.plots.find((p) => p.id === seg)!.plotNo}`) ??
    data.land.find((l) => l.id === seg)?.code ??
    data.cases.find((c) => c.id === seg)?.caseNo ??
    data.vouchers.find((v) => v.id === seg)?.voucherNo ??
    decodeURIComponent(seg)
  );
}

function Breadcrumbs() {
  const pathname = usePathname();
  const data = useData();
  const segs = pathname.split("/").filter(Boolean);
  if (segs.length <= 1) return null;
  return (
    <div className="mb-3 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground no-print">
      {segs.map((s, i) => {
        const href = "/" + segs.slice(0, i + 1).join("/");
        const last = i === segs.length - 1;
        return (
          <span key={href} className="flex items-center gap-1.5">
            {i > 0 && <span className="text-muted-foreground/50">/</span>}
            {last ? <span className="text-foreground/80">{resolveLabel(data, s)}</span> : <Link className="hover:text-foreground" href={href}>{resolveLabel(data, s)}</Link>}
          </span>
        );
      })}
    </div>
  );
}

function Notifications() {
  const data = useData();
  const roleId = useStore((s) => s.roleId);
  const update = useStore((s) => s.update);
  const router = useRouter();
  const list = data.notifications.filter((n) => !n.roles.length || n.roles.includes(roleId)).slice(0, 30);
  const unread = list.filter((n) => !n.read).length;
  const hrefOf = (kind?: string, id?: string) =>
    !kind ? undefined : ({ voucher: `/accounts/vouchers/${id}`, case: `/legal/${id}`, service: `/service/${id}`, plot: `/plots/${id}`, land: `/land/${id}`, transfer: `/plots/transfers`, member: `/members/${id}` } as Record<string, string>)[kind];
  return (
    <Popover>
      <PopoverTrigger render={<Button variant="ghost" size="icon" className="relative" aria-label="Notifications" />}>
        <Bell className="size-[18px]" />
        {unread > 0 && <span className="absolute right-1 top-1 flex size-4 items-center justify-center rounded-full bg-red-600 text-[9.5px] font-semibold text-white">{unread > 9 ? "9+" : unread}</span>}
      </PopoverTrigger>
      <PopoverContent align="end" className="w-96 p-0">
        <div className="flex items-center justify-between border-b px-4 py-2.5">
          <div className="text-sm font-semibold">Notifications</div>
          {unread > 0 && (
            <button
              className="text-xs text-primary hover:underline"
              onClick={() => update((d) => d.notifications.forEach((n) => { if (!n.roles.length || n.roles.includes(roleId)) n.read = true; }))}
            >
              Mark all read
            </button>
          )}
        </div>
        <ul className="max-h-[420px] divide-y overflow-y-auto">
          {list.length === 0 && <li className="px-4 py-8 text-center text-sm text-muted-foreground">You&apos;re all caught up.</li>}
          {list.map((n) => {
            const href = hrefOf(n.ref?.kind, n.ref?.id);
            return (
              <li key={n.id}>
                <button
                  className="flex w-full gap-3 px-4 py-3 text-left hover:bg-muted/60"
                  onClick={() => {
                    update((d) => { const x = d.notifications.find((y) => y.id === n.id); if (x) x.read = true; });
                    if (href) router.push(href);
                  }}
                >
                  <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", n.read ? "bg-transparent" : "bg-primary")} />
                  <span className="min-w-0">
                    <span className="block text-[13px] font-medium">{n.title}</span>
                    <span className="block truncate text-xs text-muted-foreground">{n.body}</span>
                    <span className="mt-0.5 block text-[11px] text-muted-foreground/70">{fmtDateTime(n.at)}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </PopoverContent>
    </Popover>
  );
}

function RoleSwitcher() {
  const roleId = useStore((s) => s.roleId);
  const setRole = useStore((s) => s.setRole);
  const router = useRouter();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="outline" className="h-9 gap-2 pl-2.5" />}>
        <span className="hidden text-xs text-muted-foreground md:inline">Viewing as</span>
        <span className="rounded-md bg-secondary px-1.5 py-0.5 text-xs font-semibold text-secondary-foreground">{ROLE_LABEL[roleId]}</span>
        <ChevronDown className="size-3.5 text-muted-foreground" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuGroup>
          <DropdownMenuLabel>Switch role (demo)</DropdownMenuLabel>
          {ROLE_ORDER.map((r) => (
            <DropdownMenuItem
              key={r}
              onClick={() => {
                setRole(r);
                router.push("/dashboard");
              }}
            >
              <span className="flex-1">{ROLE_LABEL[r]}</span>
              {r === roleId && <Check className="size-4 text-primary" />}
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function UserMenu() {
  const data = useData();
  const userId = useStore((s) => s.userId);
  const logout = useStore((s) => s.logout);
  const router = useRouter();
  const { resolvedTheme, setTheme } = useTheme();
  const user = data.users.find((u) => u.id === userId)!;
  const initials = user.name.split(" ").map((p) => p[0]).slice(0, 2).join("");
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<button className="flex items-center gap-2 rounded-lg p-1 pr-2 hover:bg-muted" />}>
        <span className="flex size-8 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">{initials}</span>
        <span className="hidden text-left leading-tight lg:block">
          <span className="block text-[13px] font-medium">{user.name}</span>
          <span className="block text-[11px] text-muted-foreground">@{user.username}</span>
        </span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52">
        <DropdownMenuItem onClick={() => router.push("/settings")}>
          <UserRound /> My profile & settings
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}>
          {resolvedTheme === "dark" ? <Sun /> : <Moon />} {resolvedTheme === "dark" ? "Light mode" : "Dark mode"}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onClick={() => {
            logout();
            router.push("/login");
          }}
        >
          <LogOut /> Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return (
    <Button variant="ghost" size="icon" aria-label="Toggle dark mode" onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}>
      {mounted && resolvedTheme === "dark" ? <Sun className="size-[18px]" /> : <Moon className="size-[18px]" />}
    </Button>
  );
}

function LoadingShell() {
  return (
    <div className="flex min-h-screen">
      <div className="hidden w-64 bg-sidebar lg:block" />
      <div className="flex-1 space-y-4 p-8">
        <Skeleton className="h-8 w-64" />
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-28 rounded-xl" />)}
        </div>
        <Skeleton className="h-72 rounded-xl" />
        <p className="text-xs text-muted-foreground">Preparing the demo data on this computer…</p>
      </div>
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const status = useStore((s) => s.status);
  const loggedIn = useStore((s) => s.loggedIn);
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (status === "ready" && !loggedIn) router.replace("/login");
  }, [status, loggedIn, router]);

  const ready = status === "ready" && loggedIn;
  const content = useMemo(() => children, [children]);
  if (!ready) return <LoadingShell />;

  return (
    <div className="flex min-h-screen">
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 lg:block no-print">
        <SidebarBody />
      </aside>
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" className="w-64 border-0 p-0" showCloseButton={false}>
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <SidebarBody onNavigate={() => setMobileOpen(false)} />
        </SheetContent>
      </Sheet>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b bg-background/85 px-4 backdrop-blur md:px-6 no-print">
          <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setMobileOpen(true)} aria-label="Open navigation">
            <Menu />
          </Button>
          <div className="flex flex-1 justify-start">
            <GlobalSearch />
          </div>
          <RoleSwitcher />
          <ThemeToggle />
          <Notifications />
          <UserMenu />
        </header>
        <main className="flex-1 px-4 py-6 md:px-8 md:py-7">
          <div className="mx-auto max-w-[1440px]">
            <Breadcrumbs />
            {content}
          </div>
        </main>
      </div>
    </div>
  );
}
