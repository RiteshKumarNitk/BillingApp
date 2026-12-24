import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/ui/cn";

type Props = {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  icon?: ReactNode;
  /** Change vs the previous period, in percent. Shown with an arrow and sign, never colour alone. */
  delta?: number | null;
  href?: string;
  /** "alert" draws attention (e.g. low stock > 0) without a coloured card background. */
  emphasis?: "default" | "alert";
  className?: string;
};

/** Compact KPI tile: label, figure, one line of context. Figures wrap instead of clipping. */
export function StatCard({ label, value, hint, icon, delta, href, emphasis = "default", className }: Props) {
  const body = (
    <>
      <div className="flex items-center justify-between gap-2">
        <p className="text-[13px] font-medium text-gray-500">{label}</p>
        {icon && (
          <span className={cn("flex h-8 w-8 items-center justify-center rounded-lg", emphasis === "alert" ? "bg-red-50 text-red-600" : "bg-primary-50 text-primary-600")}>
            {icon}
          </span>
        )}
      </div>
      <div className="mt-2 flex flex-wrap items-baseline gap-x-2 gap-y-1">
        <span className="min-w-0 break-words text-2xl font-semibold tracking-tight tabular-nums text-gray-900">{value}</span>
        {typeof delta === "number" && Number.isFinite(delta) && (
          <span className={cn("inline-flex items-center gap-0.5 text-xs font-semibold tabular-nums", delta >= 0 ? "text-emerald-700" : "text-red-700")}>
            {delta >= 0 ? <ArrowUpRight className="h-3.5 w-3.5" aria-hidden /> : <ArrowDownRight className="h-3.5 w-3.5" aria-hidden />}
            {delta >= 0 ? "+" : ""}{delta.toFixed(1)}%
          </span>
        )}
      </div>
      {hint && <p className="mt-1 text-xs text-gray-500">{hint}</p>}
    </>
  );
  const cls = cn(
    "block rounded-2xl border bg-white p-4 shadow-card transition-shadow",
    emphasis === "alert" ? "border-red-200" : "border-gray-200/80",
    href && "hover:shadow-raised focus-visible:shadow-raised",
    className
  );
  return href ? <Link href={href} className={cls}>{body}</Link> : <div className={cls}>{body}</div>;
}
