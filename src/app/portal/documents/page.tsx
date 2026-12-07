"use client";

import { useState } from "react";
import { toast } from "sonner";
import { FileCheck2, FileText, Printer } from "lucide-react";
import { useData, useStore } from "@/lib/store";
import { usePortal } from "@/lib/portal";
import { fmtDate } from "@/lib/format";
import { createServiceRequest } from "@/lib/actions";
import { PrintDialog } from "@/components/kit";
import { AllotmentLetterDoc, NoticeDoc } from "@/components/print-docs";
import { PortalCard } from "@/components/portal";
import { Button } from "@/components/ui/button";
import { DOC_TYPE } from "@/app/(app)/documents/tabs";

export default function PortalDocuments() {
  const data = useData();
  const update = useStore((s) => s.update);
  const memberId = usePortal((s) => s.memberId)!;
  const [print, setPrint] = useState<{ kind: "allot" | "notice"; id: string } | null>(null);
  const plots = data.plots.filter((p) => p.memberId === memberId && ["allotted", "possession"].includes(p.status));
  const plotIds = new Set(data.plots.filter((p) => p.memberId === memberId).map((p) => p.id));
  const docs = data.documents.filter((d) => d.links.some((l) => (l.kind === "member" && l.id === memberId) || (l.kind === "plot" && plotIds.has(l.id))));
  const notices = data.notices.filter((n) => n.memberId === memberId && n.status !== "draft");
  const requested = new Set(data.serviceRequests.filter((s) => s.memberId === memberId && s.subject.startsWith("NOC request") && s.status !== "resolved").map((s) => s.plotId));

  const requestNoc = (plotId: string, plotNo: string) => {
    update((d) => { createServiceRequest(d, { memberId, plotId, category: "other", priority: "medium", subject: `NOC request — plot ${plotNo}`, description: "Requested from the resident portal. Purpose to be confirmed at the office.", source: "portal" }, memberId); }, { action: "Created", entity: "service", entityId: plotId, summary: `NOC requested for plot ${plotNo} via resident portal`, by: memberId });
    toast.success("NOC request sent", { description: "The office checks your dues and calls you when it's ready to collect." });
  };

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">Documents</h1>
      {plots.length > 0 && (
        <PortalCard title="Allotment letters and NOCs">
          <ul className="divide-y">
            {plots.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center gap-3 py-3 text-sm">
                <FileCheck2 className="size-5 text-primary" />
                <div className="flex-1"><div className="font-medium">Plot {p.plotNo}</div><div className="text-xs text-muted-foreground">{p.size} · {p.street}, Block {p.block}</div></div>
                {p.bookingId && <Button size="sm" variant="outline" onClick={() => setPrint({ kind: "allot", id: p.bookingId! })}><Printer /> Allotment letter</Button>}
                <Button size="sm" variant="outline" disabled={requested.has(p.id)} onClick={() => requestNoc(p.id, p.plotNo)}>{requested.has(p.id) ? "NOC requested" : "Request NOC"}</Button>
              </li>
            ))}
          </ul>
        </PortalCard>
      )}
      {notices.length > 0 && (
        <PortalCard title="Notices from the society">
          <ul className="divide-y">{notices.map((n) => <li key={n.id} className="flex items-center gap-3 py-3 text-sm"><FileText className="size-5 text-red-600" /><div className="flex-1"><div className="font-medium">{n.subject}</div><div className="text-xs text-muted-foreground">{n.noticeNo} · sent {fmtDate(n.sentOn)}{n.replyBy && ` · reply by ${fmtDate(n.replyBy)}`}</div></div><Button size="sm" variant="outline" onClick={() => setPrint({ kind: "notice", id: n.id })}>Read</Button></li>)}</ul>
        </PortalCard>
      )}
      <PortalCard title="Documents on file">
        {docs.length === 0 ? <p className="text-sm text-muted-foreground">No documents on file yet.</p> : (
          <ul className="divide-y">{docs.map((d) => <li key={d.id} className="flex items-center gap-3 py-2.5 text-sm"><FileText className="size-4 text-muted-foreground" /><div className="flex-1"><div>{d.title}</div><div className="text-xs text-muted-foreground">{DOC_TYPE[d.type]} · {fmtDate(d.versions.at(-1)!.uploadedAt)}</div></div></li>)}</ul>
        )}
        <p className="mt-3 text-xs text-muted-foreground">Need a copy of something on file? Visit the society office with your CNIC.</p>
      </PortalCard>
      <PrintDialog open={!!print} onOpenChange={(o) => !o && setPrint(null)} title={print?.kind === "allot" ? "Allotment letter" : "Notice"}>
        {print?.kind === "allot" && <AllotmentLetterDoc d={data} b={data.bookings.find((b) => b.id === print.id)!} />}
        {print?.kind === "notice" && <NoticeDoc n={data.notices.find((n) => n.id === print.id)!} />}
      </PrintDialog>
    </div>
  );
}
