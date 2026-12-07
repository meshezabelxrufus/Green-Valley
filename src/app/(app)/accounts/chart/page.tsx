"use client";

import Link from "next/link";
import { Fragment } from "react";
import { useData } from "@/lib/store";
import { pkr } from "@/lib/format";
import { accountBalances } from "@/lib/selectors";
import type { Account } from "@/lib/types";
import { PageHeader, Panel } from "@/components/common";
import { cn } from "@/lib/utils";
import { AccountTabs } from "../tabs";

const NORMAL_CREDIT = new Set(["liability", "equity", "income"]);

export default function ChartPage() {
  const data = useData();
  const bal = accountBalances(data);
  const kids = (code?: string) => data.accounts.filter((a) => a.parentCode === code);
  const total = (a: Account): number => (a.isGroup ? kids(a.code).reduce((s, k) => s + total(k), 0) : bal[a.code] ?? 0);
  const shown = (a: Account) => (NORMAL_CREDIT.has(a.type) ? -total(a) : total(a));

  const render = (a: Account, depth: number): React.ReactNode => (
    <Fragment key={a.code}>
      <tr className={cn(a.isGroup ? "bg-muted/30 font-semibold" : "hover:bg-muted/30")}>
        <td className="px-5 py-2 font-mono text-xs text-muted-foreground">{a.code}</td>
        <td className="py-2" style={{ paddingLeft: depth * 20 + 12 }}>
          {a.isGroup ? a.name : <Link href={`/accounts/reports?tab=gl&acct=${a.code}`} className="hover:text-primary hover:underline">{a.name}</Link>}
        </td>
        <td className="px-3 py-2 capitalize text-muted-foreground">{a.type}</td>
        <td className="px-3 py-2 text-xs text-muted-foreground">{a.isGroup ? "Group" : "Posting"}</td>
        <td className="tnum px-5 py-2 text-right">{pkr(shown(a))}</td>
      </tr>
      {kids(a.code).map((k) => render(k, depth + 1))}
    </Fragment>
  );

  return (
    <>
      <PageHeader title="Accounts" description="Chart of accounts with balances to date. Only posting accounts take entries; groups add up their children." />
      <AccountTabs />
      <Panel bodyClassName="p-0">
        <table className="w-full text-[13px]">
          <thead className="bg-muted/40 text-xs text-muted-foreground"><tr><th className="w-24 px-5 py-2 text-left font-medium">Code</th><th className="px-3 py-2 text-left font-medium">Account</th><th className="px-3 py-2 text-left font-medium">Type</th><th className="px-3 py-2 text-left font-medium">Kind</th><th className="px-5 py-2 text-right font-medium">Balance</th></tr></thead>
          <tbody className="divide-y">{kids(undefined).map((a) => render(a, 0))}</tbody>
        </table>
      </Panel>
    </>
  );
}
