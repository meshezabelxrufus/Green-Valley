"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { HandCoins } from "lucide-react";
import { useData } from "@/lib/store";
import { DEMO_TODAY } from "@/lib/config";
import { fmtDate, pkr } from "@/lib/format";
import { bookingSummary, receivedAmount } from "@/lib/selectors";
import { Empty, PageHeader, Panel } from "@/components/common";
import { MemberPicker, ReceivePaymentDialog } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { AccountTabs } from "../tabs";

export default function ReceivePage() {
  const data = useData();
  const [memberId, setMemberId] = useState<string>();
  const [bookingId, setBookingId] = useState<string>();
  const member = data.members.find((m) => m.id === memberId);
  const bookings = data.bookings.filter((b) => b.memberId === memberId && b.status === "active");
  const today = useMemo(() => data.vouchers.filter((v) => v.type === "RV" && v.date === DEMO_TODAY && v.status === "posted").reverse(), [data.vouchers]);

  return (
    <>
      <PageHeader title="Accounts" description="Take an instalment payment at the counter. The receipt allocates to the oldest dues first and adds any late surcharge." />
      <AccountTabs />
      <div className="grid gap-4 xl:grid-cols-[1fr_380px]">
        <div className="space-y-4">
          <Panel title="1. Find the member">
            <MemberPicker value={memberId} onChange={setMemberId} />
          </Panel>
          <Panel title="2. Pick the plot" description={member ? `${member.name} · ${member.membershipNo} · ${member.phone}` : "Select a member first."} bodyClassName="p-0">
            {!member ? <Empty icon={HandCoins} title="No member selected" hint="Search by name, CNIC or membership number." /> : bookings.length === 0 ? <Empty title="No active bookings" hint="This member has no plot with instalments due." /> : (
              <ul className="divide-y">
                {bookings.map((b) => {
                  const s = bookingSummary(b);
                  const plot = data.plots.find((p) => p.id === b.plotId)!;
                  return (
                    <li key={b.id} className="flex flex-wrap items-center gap-4 px-5 py-3 text-[13px]">
                      <div className="min-w-[120px]"><Link href={`/plots/${plot.id}`} className="font-semibold text-primary hover:underline">{plot.plotNo}</Link><div className="text-xs text-muted-foreground">{plot.size} · {b.bookingNo}</div></div>
                      <div className="flex-1 text-xs text-muted-foreground">Paid {pkr(s.paid)} of {pkr(b.netPrice)} ({s.pctPaid}%)<br />{s.next ? `Next ${pkr(s.next.amount - s.next.paidAmount)} on ${fmtDate(s.next.dueDate)}` : "No upcoming instalments"}</div>
                      <div className={s.overdue ? "tnum font-semibold text-red-600 dark:text-red-400" : "text-muted-foreground"}>{s.overdue ? `${pkr(s.overdue)} overdue` : "Nothing overdue"}</div>
                      <Button size="sm" onClick={() => setBookingId(b.id)}><HandCoins /> Receive</Button>
                    </li>
                  );
                })}
              </ul>
            )}
          </Panel>
        </div>
        <Panel title="Today's receipts" description={`${today.length} receipts · ${pkr(today.reduce((s, v) => s + receivedAmount(v), 0))}`} bodyClassName="p-0">
          {today.length === 0 ? <Empty title="No receipts yet today" /> : (
            <ul className="max-h-[520px] divide-y overflow-y-auto">
              {today.map((v) => (
                <li key={v.id}><Link href={`/accounts/vouchers/${v.id}`} className="flex items-center justify-between gap-3 px-5 py-2 text-[13px] hover:bg-muted/40"><span className="min-w-0"><span className="font-mono text-xs text-muted-foreground">{v.voucherNo}</span><span className="block truncate">{v.narration}</span></span><span className="tnum shrink-0 font-medium">{pkr(receivedAmount(v))}</span></Link></li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
      <ReceivePaymentDialog bookingId={bookingId} open={!!bookingId} onOpenChange={(o) => !o && setBookingId(undefined)} />
    </>
  );
}
