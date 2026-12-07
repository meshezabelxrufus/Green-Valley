"use client";

import { toast } from "sonner";
import { LogOut, Monitor, Smartphone } from "lucide-react";
import { useData, useStore } from "@/lib/store";
import { fmtDateTime } from "@/lib/format";
import { userName } from "@/lib/selectors";
import { PageHeader, Panel } from "@/components/common";
import { Button } from "@/components/ui/button";
import { SecurityTabs } from "../tabs";

export default function SessionsPage() {
  const data = useData();
  const update = useStore((s) => s.update);
  const end = (id: string, who: string) => {
    update((d) => { d.sessions = d.sessions.filter((s) => s.id !== id); }, { action: "Updated", entity: "user", entityId: id, summary: `Session ended for ${who}` });
    toast.success(`${who} signed out`);
  };
  return (
    <>
      <PageHeader title="Users & Security" description={`Who is signed in right now. Idle sessions end after ${data.security.sessionTimeoutMinutes} minutes.`} />
      <SecurityTabs />
      <Panel bodyClassName="p-0">
        <ul className="divide-y">
          {data.sessions.map((s) => {
            const mobile = /android|iphone/i.test(s.device);
            const Icon = mobile ? Smartphone : Monitor;
            return (
              <li key={s.id} className="flex flex-wrap items-center gap-4 px-5 py-3 text-[13px]">
                <Icon className="size-5 text-muted-foreground" />
                <div className="min-w-48 flex-1"><div className="font-medium">{userName(data, s.userId)}</div><div className="text-xs text-muted-foreground">{s.device}</div></div>
                <div className="font-mono text-xs">{s.ip}</div>
                <div className="text-xs text-muted-foreground">Since {fmtDateTime(s.startedAt)}<br />Last seen {fmtDateTime(s.lastSeen)}</div>
                <Button size="xs" variant="outline" onClick={() => end(s.id, userName(data, s.userId))}><LogOut /> End session</Button>
              </li>
            );
          })}
          {data.sessions.length === 0 && <li className="px-5 py-6 text-center text-sm text-muted-foreground">No active sessions.</li>}
        </ul>
      </Panel>
    </>
  );
}
