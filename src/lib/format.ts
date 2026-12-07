// Formatting helpers: Pakistani number grouping, dates, areas.

/** 1250000 -> "12,50,000" (lakh/crore grouping). */
export function groupPk(n: number): string {
  const neg = n < 0;
  const s = Math.round(Math.abs(n)).toString();
  let out: string;
  if (s.length <= 3) out = s;
  else {
    const last3 = s.slice(-3);
    let rest = s.slice(0, -3);
    const parts: string[] = [];
    while (rest.length > 2) {
      parts.unshift(rest.slice(-2));
      rest = rest.slice(0, -2);
    }
    if (rest) parts.unshift(rest);
    out = parts.join(",") + "," + last3;
  }
  return (neg ? "-" : "") + out;
}

/** 1250000 -> "Rs 12,50,000" */
export function pkr(n: number): string {
  return (n < 0 ? "-Rs " : "Rs ") + groupPk(Math.abs(n));
}

/** Short form for KPI cards: 1.25 Cr, 45.0 Lac, 85K */
export function pkrShort(n: number): string {
  const a = Math.abs(n);
  const sign = n < 0 ? "-" : "";
  if (a >= 10_000_000) return `${sign}Rs ${(a / 10_000_000).toFixed(2)} Cr`;
  if (a >= 100_000) return `${sign}Rs ${(a / 100_000).toFixed(1)} Lac`;
  if (a >= 1_000) return `${sign}Rs ${(a / 1_000).toFixed(0)}K`;
  return `${sign}Rs ${a}`;
}

/** "2026-12-06" -> "06-12-2026" */
export function fmtDate(iso?: string): string {
  if (!iso) return "—";
  const [y, m, d] = iso.slice(0, 10).split("-");
  return `${d}-${m}-${y}`;
}

/** Full timestamp -> "06-12-2026 14:32" */
export function fmtDateTime(iso?: string): string {
  if (!iso) return "—";
  const t = iso.length > 10 ? iso.slice(11, 16) : "";
  return `${fmtDate(iso)}${t ? " " + t : ""}`;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "2026-11" -> "Nov 2026" */
export function fmtMonth(ym: string): string {
  const [y, m] = ym.split("-");
  return `${MONTHS[Number(m) - 1]} ${y}`;
}

/** 37 kanal 5 marla -> "37 K 5 M" */
export function fmtArea(kanal: number, marla: number): string {
  return marla ? `${kanal} K ${marla} M` : `${kanal} Kanal`;
}

export function totalKanal(kanal: number, marla: number): number {
  return kanal + marla / 20;
}

// ── Date arithmetic on ISO date strings (UTC, so timezones never shift a day) ──

export function parseISO(iso: string): Date {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function toISO(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function addDays(iso: string, days: number): string {
  const d = parseISO(iso);
  d.setUTCDate(d.getUTCDate() + days);
  return toISO(d);
}

export function addMonths(iso: string, months: number): string {
  const d = parseISO(iso);
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + months);
  const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day, last));
  return toISO(d);
}

export function daysBetween(a: string, b: string): number {
  return Math.round((parseISO(b).getTime() - parseISO(a).getTime()) / 86_400_000);
}

export function monthKey(iso: string): string {
  return iso.slice(0, 7);
}
