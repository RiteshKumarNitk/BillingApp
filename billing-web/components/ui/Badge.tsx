import type { ReactNode } from "react";
import { cn } from "@/lib/ui/cn";
import { statusStyle, type Tone } from "@/lib/ui/status";

const TONES: Record<Tone, string> = {
  neutral: "bg-gray-100 text-gray-700 ring-gray-200",
  primary: "bg-primary-50 text-primary-700 ring-primary-200",
  success: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  warning: "bg-amber-50 text-amber-800 ring-amber-200",
  danger: "bg-red-50 text-red-700 ring-red-200",
  info: "bg-sky-50 text-sky-800 ring-sky-200",
};
const DOTS: Record<Tone, string> = {
  neutral: "bg-gray-400", primary: "bg-primary-500", success: "bg-emerald-500", warning: "bg-amber-500", danger: "bg-red-500", info: "bg-sky-500",
};

export function Badge({ tone = "neutral", dot = false, className, children }: { tone?: Tone; dot?: boolean; className?: string; children: ReactNode }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset", TONES[tone], className)}>
      {dot && <span className={cn("h-1.5 w-1.5 rounded-full", DOTS[tone])} aria-hidden />}
      {children}
    </span>
  );
}

/** A status chip with the shared colour and wording (lib/ui/status.ts). Colour is never the only signal: the label is always shown. */
export function StatusBadge({ status, className }: { status: string | null | undefined; className?: string }) {
  const s = statusStyle(status);
  return <Badge tone={s.tone} dot className={className}>{s.label}</Badge>;
}
