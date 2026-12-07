"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Grid3x3, Map, Scale, Search, Receipt, User } from "lucide-react";
import { Command, CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { useData } from "@/lib/store";
import { fmtDate } from "@/lib/format";

type Hit = { id: string; href: string; title: string; sub: string };

export function GlobalSearch() {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const data = useData();
  const router = useRouter();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const groups = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (term.length < 2) return null;
    const has = (...xs: (string | undefined)[]) => xs.some((x) => x?.toLowerCase().includes(term));
    const take = <T,>(arr: T[], f: (x: T) => boolean, map: (x: T) => Hit) => {
      const out: Hit[] = [];
      for (const x of arr) {
        if (f(x)) out.push(map(x));
        if (out.length >= 6) break;
      }
      return out;
    };
    return [
      { label: "Members", icon: User, hits: take(data.members, (m) => has(m.name, m.membershipNo, m.cnic, m.phone), (m) => ({ id: m.id, href: `/members/${m.id}`, title: m.name, sub: `${m.membershipNo} · ${m.cnic}` })) },
      { label: "Plots", icon: Grid3x3, hits: take(data.plots, (p) => has(p.plotNo, `plot ${p.plotNo}`), (p) => ({ id: p.id, href: `/plots/${p.id}`, title: `Plot ${p.plotNo}`, sub: `${p.size} · ${p.street}` })) },
      { label: "Land parcels", icon: Map, hits: take(data.land, (l) => has(l.code, l.khasraNo, l.mauza, ...l.owners.map((o) => o.name)), (l) => ({ id: l.id, href: `/land/${l.id}`, title: `${l.code} · Khasra ${l.khasraNo}`, sub: l.mauza })) },
      { label: "Legal cases", icon: Scale, hits: take(data.cases, (c) => has(c.caseNo, c.title), (c) => ({ id: c.id, href: `/legal/${c.id}`, title: c.caseNo, sub: c.title })) },
      { label: "Vouchers", icon: Receipt, hits: take(data.vouchers, (v) => has(v.voucherNo, v.narration, v.instrumentNo), (v) => ({ id: v.id, href: `/accounts/vouchers/${v.id}`, title: v.voucherNo, sub: `${fmtDate(v.date)} · ${v.narration}` })) },
    ].filter((g) => g.hits.length);
  }, [q, data]);

  const go = (href: string) => {
    setOpen(false);
    setQ("");
    router.push(href);
  };

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="flex h-9 w-full max-w-md items-center gap-2 rounded-lg border bg-background px-3 text-sm text-muted-foreground transition-colors hover:border-ring/50"
      >
        <Search className="size-4" />
        <span className="flex-1 truncate text-left">Search members, plots, CNIC, Khasra, vouchers…</span>
        <kbd className="hidden rounded border bg-muted px-1.5 py-0.5 font-mono text-[10px] sm:inline">⌘K</kbd>
      </button>
      <CommandDialog open={open} onOpenChange={setOpen} title="Search" description="Search across the society's records" className="sm:max-w-xl">
        <Command shouldFilter={false}>
          <CommandInput placeholder="Type a name, CNIC, plot no. (e.g. A-45), Khasra or voucher no." value={q} onValueChange={setQ} />
          <CommandList className="max-h-96">
            {groups === null ? (
              <div className="px-3 py-6 text-center text-xs text-muted-foreground">Type at least 2 characters</div>
            ) : (
              <CommandEmpty>No records match “{q}”.</CommandEmpty>
            )}
            {groups?.map((g) => (
              <CommandGroup key={g.label} heading={g.label}>
                {g.hits.map((h) => (
                  <CommandItem key={h.id} value={h.href} onSelect={() => go(h.href)}>
                    <g.icon className="text-muted-foreground" />
                    <div className="min-w-0">
                      <div className="truncate font-medium">{h.title}</div>
                      <div className="truncate text-xs text-muted-foreground">{h.sub}</div>
                    </div>
                  </CommandItem>
                ))}
              </CommandGroup>
            ))}
          </CommandList>
        </Command>
      </CommandDialog>
    </>
  );
}
