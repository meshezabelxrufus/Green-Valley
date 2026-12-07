"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { ExternalLink, FileText, Plus, Printer, ShieldCheck } from "lucide-react";
import { usePortal } from "@/lib/portal";
import { useData, useStore } from "@/lib/store";
import { fmtDate, pkr } from "@/lib/format";
import { DEMO_TODAY } from "@/lib/config";
import { KYC_STATUS, SERVICE_STATUS } from "@/lib/status";
import { bookingSummary, docsFor, memberLedger, memberPlots, userName } from "@/lib/selectors";
import { Empty, PageHeader, Panel, PlotStatusBadge, StatusBadge } from "@/components/common";
import { KeyValues, MiniStat, PrintDialog, Timeline } from "@/components/kit";
import { StatementDoc } from "@/components/print-docs";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

const MSTATUS = { active: "good", inactive: "neutral", blacklisted: "critical" } as const;
const th = "px-4 py-2 text-left font-medium";
const td = "px-4 py-2";

export default function MemberPage() {
  const { id } = useParams<{ id: string }>();
  const data = useData();
  const update = useStore((s) => s.update);
  const userId = useStore((s) => s.userId);
  const [print, setPrint] = useState(false);
  const portalSignIn = usePortal((s) => s.signIn);
  const m = data.members.find((x) => x.id === id);
  if (!m) return <Empty title="Member not found" />;

  const plots = memberPlots(data, m.id);
  const bookings = data.bookings.filter((b) => b.memberId === m.id);
  const sums = bookings.filter((b) => b.status === "active").map(bookingSummary);
  const ledger = memberLedger(data, m.id);
  const balance = ledger.at(-1)?.balance ?? 0;
  const docs = docsFor(data, "member", m.id);
  const tickets = data.serviceRequests.filter((s) => s.memberId === m.id);
  const bills = data.bills.filter((b) => b.memberId === m.id);
  const unpaidBills = bills.filter((b) => b.status !== "paid");

  const toggleKyc = (item: string, done: boolean) => {
    update((d) => {
      const x = d.members.find((y) => y.id === m.id)!;
      x.kyc.checklist = x.kyc.checklist.map((c) => (c.item === item ? { ...c, done } : c));
      const n = x.kyc.checklist.filter((c) => c.done).length;
      x.kyc.status = n === x.kyc.checklist.length ? "verified" : n === 0 ? "pending" : "partial";
      if (x.kyc.status === "verified") { x.kyc.verifiedBy = userId; x.kyc.verifiedOn = DEMO_TODAY; }
    }, { action: "Updated", entity: "member", entityId: m.id, summary: `KYC ${done ? "received" : "removed"}: ${item} (${m.name})` });
  };
  const setStatus = (status: "active" | "inactive" | "blacklisted") => {
    update((d) => {
      const x = d.members.find((y) => y.id === m.id)!;
      x.status = status;
      x.history.push({ at: DEMO_TODAY, event: "Status changed", detail: `Marked ${status}` });
    }, { action: "Updated", entity: "member", entityId: m.id, summary: `${m.name} marked ${status}` });
    toast.success(`${m.name} marked ${status}`);
  };

  return (
    <>
      <PageHeader
        title={m.name}
        description={<>{m.guardianType} {m.guardianName} · {m.membershipNo} · <StatusBadge tone={MSTATUS[m.status]}>{m.status}</StatusBadge> <StatusBadge tone={KYC_STATUS[m.kyc.status].tone}>KYC {KYC_STATUS[m.kyc.status].label.toLowerCase()}</StatusBadge></>}
        actions={<>
          <Button variant="outline" onClick={() => { portalSignIn(m.id); window.open("/portal", "_blank"); }}><ExternalLink /> View as resident</Button>
          <Button variant="outline" onClick={() => setPrint(true)}><Printer /> Statement</Button>
          {m.status !== "blacklisted" ? <Button variant="outline" onClick={() => setStatus(m.status === "active" ? "inactive" : "active")}>{m.status === "active" ? "Mark inactive" : "Reactivate"}</Button> : <Button variant="outline" onClick={() => setStatus("active")}>Remove from blacklist</Button>}
          <Button render={<Link href={`/plots/book?member=${m.id}`} />} nativeButton={false}><Plus /> Book a plot</Button>
        </>}
      />
      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        <MiniStat label="Plots" value={plots.filter((p) => p.status !== "reserved").length} sub={plots.length ? plots.slice(0, 3).map((p) => p.plotNo).join(", ") + (plots.length > 3 ? ` +${plots.length - 3} more` : "") : "None"} />
        <MiniStat label="Paid on plots" value={pkr(sums.reduce((s, x) => s + x.paid, 0))} sub={`${pkr(sums.reduce((s, x) => s + x.outstanding, 0))} still to pay`} />
        <MiniStat label="Overdue" value={pkr(sums.reduce((s, x) => s + x.overdue, 0))} tone={sums.some((x) => x.overdue) ? "critical" : undefined} sub={`${sums.reduce((s, x) => s + x.overdueCount, 0)} instalments`} />
        <MiniStat label="Unpaid bills" value={pkr(unpaidBills.reduce((s, b) => s + b.total + b.arrears - b.paidAmount, 0))} sub={`${unpaidBills.length} bills`} />
      </div>

      <Tabs defaultValue="profile">
        <TabsList variant="line" className="mb-4 w-full justify-start overflow-x-auto">
          <TabsTrigger value="profile">Profile</TabsTrigger>
          <TabsTrigger value="plots">Plots ({plots.length})</TabsTrigger>
          <TabsTrigger value="ledger">Ledger</TabsTrigger>
          <TabsTrigger value="family">Family & nominees</TabsTrigger>
          <TabsTrigger value="docs">Documents ({docs.length})</TabsTrigger>
          <TabsTrigger value="service">Service ({tickets.length})</TabsTrigger>
          <TabsTrigger value="history">History</TabsTrigger>
        </TabsList>

        <TabsContent value="profile">
          <div className="grid gap-4 xl:grid-cols-[1fr_340px]">
            <Panel title="Personal details">
              <KeyValues items={[
                ["CNIC", <span key="c" className="tnum">{m.cnic}</span>], ["Mobile", m.phone], ["Email", m.email ?? "—"],
                ["Gender", m.gender === "male" ? "Male" : "Female"], ["Date of birth", fmtDate(m.dob)], ["Occupation", m.occupation],
                ["Address", m.address], ["City", m.city], ["Member since", fmtDate(m.joinedOn)],
                ["Portal PIN", <span key="p" className="font-mono">{m.portalPin}</span>],
              ]} />
            </Panel>
            <Panel title="KYC checklist" description={m.kyc.verifiedOn ? `Verified by ${userName(data, m.kyc.verifiedBy ?? "")} on ${fmtDate(m.kyc.verifiedOn)}` : "Tick items as they are received."} action={<ShieldCheck className="size-4 text-muted-foreground" />}>
              <div className="space-y-3">
                {m.kyc.checklist.map((c) => (
                  <label key={c.item} className="flex items-center gap-2.5 text-sm">
                    <Checkbox checked={c.done} onCheckedChange={(v) => toggleKyc(c.item, !!v)} />
                    <span className={c.done ? "" : "text-muted-foreground"}>{c.item}</span>
                  </label>
                ))}
              </div>
            </Panel>
          </div>
        </TabsContent>

        <TabsContent value="plots">
          <Panel bodyClassName="p-0">
            {plots.length === 0 ? <Empty title="No plots yet" hint="Book a plot for this member to start a file." /> : (
              <table className="w-full text-[13px]">
                <thead className="bg-muted/40 text-xs text-muted-foreground"><tr><th className={th}>Plot</th><th className={th}>Size</th><th className={th}>Status</th><th className={th}>Booked</th><th className={`${th} text-right`}>Price</th><th className={`${th} text-right`}>Paid</th><th className={`${th} text-right`}>Overdue</th><th className={th}>Next due</th></tr></thead>
                <tbody className="divide-y">
                  {plots.map((p) => {
                    const b = bookings.find((x) => x.id === p.bookingId);
                    const s = b && bookingSummary(b);
                    return (
                      <tr key={p.id}>
                        <td className={td}><Link href={`/plots/${p.id}`} className="font-semibold text-primary hover:underline">{p.plotNo}</Link></td>
                        <td className={td}>{p.size}</td>
                        <td className={td}><PlotStatusBadge status={p.status} /></td>
                        <td className={td}>{b ? fmtDate(b.date) : "—"}</td>
                        <td className={`${td} tnum text-right`}>{pkr(b?.netPrice ?? p.price)}</td>
                        <td className={`${td} tnum text-right`}>{s ? `${pkr(s.paid)} (${s.pctPaid}%)` : "—"}</td>
                        <td className={`${td} tnum text-right ${s?.overdue ? "text-red-600 dark:text-red-400" : ""}`}>{s?.overdue ? pkr(s.overdue) : "—"}</td>
                        <td className={td}>{s?.next ? `${pkr(s.next.amount - s.next.paidAmount)} on ${fmtDate(s.next.dueDate)}` : "—"}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </Panel>
        </TabsContent>

        <TabsContent value="ledger">
          <Panel title="Statement of account" description={`Balance payable: ${pkr(balance)}`} action={<Button size="sm" variant="outline" onClick={() => setPrint(true)}><Printer /> Print</Button>} bodyClassName="p-0 max-h-[560px] overflow-auto">
            {ledger.length === 0 ? <Empty title="No transactions" /> : (
              <table className="w-full text-[13px]">
                <thead className="sticky top-0 bg-card text-xs text-muted-foreground"><tr><th className={th}>Date</th><th className={th}>Voucher</th><th className={th}>Description</th><th className={th}>Head</th><th className={`${th} text-right`}>Charged</th><th className={`${th} text-right`}>Paid</th><th className={`${th} text-right`}>Balance</th></tr></thead>
                <tbody className="divide-y">
                  {ledger.map((r, i) => (
                    <tr key={i}>
                      <td className={`${td} whitespace-nowrap`}>{fmtDate(r.date)}</td>
                      <td className={td}><Link className="font-mono text-xs text-primary hover:underline" href={`/accounts/vouchers/${r.voucherId}`}>{r.voucherNo}</Link></td>
                      <td className={`${td} max-w-[340px] truncate`}>{r.narration}</td>
                      <td className={`${td} text-muted-foreground`}>{r.account}</td>
                      <td className={`${td} tnum text-right`}>{r.debit ? pkr(r.debit) : ""}</td>
                      <td className={`${td} tnum text-right`}>{r.credit ? pkr(r.credit) : ""}</td>
                      <td className={`${td} tnum text-right font-medium`}>{pkr(r.balance)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Panel>
        </TabsContent>

        <TabsContent value="family">
          <div className="grid gap-4 lg:grid-cols-2">
            <Panel title="Nominees" bodyClassName="p-0">
              {m.nominees.length === 0 ? <Empty title="No nominees" /> : (
                <table className="w-full text-[13px]"><thead className="bg-muted/40 text-xs text-muted-foreground"><tr><th className={th}>Name</th><th className={th}>Relation</th><th className={th}>CNIC</th><th className={`${th} text-right`}>Share</th></tr></thead>
                  <tbody className="divide-y">{m.nominees.map((n, i) => <tr key={i}><td className={td}>{n.name}<div className="text-xs text-muted-foreground">{n.phone}</div></td><td className={td}>{n.relation}</td><td className={`${td} tnum`}>{n.cnic}</td><td className={`${td} text-right`}>{n.sharePct}%</td></tr>)}</tbody></table>
              )}
            </Panel>
            <Panel title="Family members" bodyClassName="p-0">
              {m.family.length === 0 ? <Empty title="No family recorded" /> : (
                <table className="w-full text-[13px]"><thead className="bg-muted/40 text-xs text-muted-foreground"><tr><th className={th}>Name</th><th className={th}>Relation</th><th className={th}>CNIC</th><th className={th}>Born</th></tr></thead>
                  <tbody className="divide-y">{m.family.map((f, i) => <tr key={i}><td className={td}>{f.name}</td><td className={td}>{f.relation}</td><td className={`${td} tnum`}>{f.cnic ?? "—"}</td><td className={td}>{f.dob ? fmtDate(f.dob) : "—"}</td></tr>)}</tbody></table>
              )}
            </Panel>
          </div>
        </TabsContent>

        <TabsContent value="docs">
          <Panel bodyClassName="p-0" action={<Button size="sm" variant="outline" render={<Link href={`/documents?member=${m.id}`} />} nativeButton={false}>Open in library</Button>} title="Documents">
            {docs.length === 0 ? <Empty icon={FileText} title="No documents" /> : (
              <ul className="divide-y">{docs.map((doc) => { const v = doc.versions.at(-1)!; return (
                <li key={doc.id} className="flex items-center gap-3 px-5 py-2.5 text-[13px]"><FileText className="size-4 text-muted-foreground" /><div className="min-w-0 flex-1"><div className="truncate font-medium">{doc.title}</div><div className="text-xs text-muted-foreground">{doc.docNo} · v{v.version} · {v.sizeKb} KB · {fmtDate(v.uploadedAt)}</div></div></li>
              ); })}</ul>
            )}
          </Panel>
        </TabsContent>

        <TabsContent value="service">
          <Panel bodyClassName="p-0" title="Service requests" action={<Button size="sm" variant="outline" render={<Link href={`/service/new?member=${m.id}`} />} nativeButton={false}><Plus /> New request</Button>}>
            {tickets.length === 0 ? <Empty title="No service requests" /> : (
              <ul className="divide-y">{tickets.map((t) => (
                <li key={t.id}><Link href={`/service/${t.id}`} className="flex items-center gap-3 px-5 py-2.5 text-[13px] hover:bg-muted/40"><span className="font-mono text-xs text-muted-foreground">{t.ticketNo}</span><span className="flex-1 truncate">{t.subject}</span><span className="text-xs text-muted-foreground">{fmtDate(t.createdAt)}</span><StatusBadge tone={SERVICE_STATUS[t.status].tone}>{SERVICE_STATUS[t.status].label}</StatusBadge></Link></li>
              ))}</ul>
            )}
          </Panel>
        </TabsContent>

        <TabsContent value="history">
          <Panel>
            <Timeline items={[...m.history].reverse().map((h) => ({ at: fmtDate(h.at), title: h.event, body: h.detail }))} />
          </Panel>
        </TabsContent>
      </Tabs>

      <PrintDialog open={print} onOpenChange={setPrint} title="Statement of account">
        <StatementDoc d={data} m={m} />
      </PrintDialog>
    </>
  );
}
