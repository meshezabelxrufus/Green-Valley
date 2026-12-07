import { SOCIETY } from "@/lib/config";
import { cn } from "@/lib/utils";

/** Logo mark: a roofline over a leaf, in a rounded square. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={cn("size-8", className)} aria-hidden>
      <rect width="32" height="32" rx="8" fill="currentColor" />
      <path d="M7 15.5 16 8l9 7.5" fill="none" stroke="var(--logo-ink, #fff)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M16 25c-4.2 0-6-2.9-6-5.6 3.9-.4 6 1.4 6 5.6Zm0 0c4.2 0 6-2.9 6-5.6-3.9-.4-6 1.4-6 5.6Zm0 0v-8" fill="none" stroke="var(--logo-ink, #fff)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Wordmark({ className, sub = true }: { className?: string; sub?: boolean }) {
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <LogoMark className="text-primary" />
      <div className="leading-tight">
        <div className="text-[15px] font-semibold tracking-tight">{SOCIETY.shortName}</div>
        {sub && <div className="text-[11px] opacity-70">Housing Society ERP</div>}
      </div>
    </div>
  );
}
