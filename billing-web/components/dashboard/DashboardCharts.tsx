"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { BarChart3, PieChart } from "lucide-react";
import { CHART, TOOLTIP_STYLE } from "@/lib/ui/chartTheme";
import { rupees, rupeesCompact } from "@/lib/ui/format";
import { EmptyState } from "@/components/ui/EmptyState";
import { Skeleton } from "@/components/ui/Skeleton";
import { cn } from "@/lib/ui/cn";

type SalesDataPoint = { date: string; total: number };
type CategoryDataPoint = { name: string; value: number };

function useMounted() {
  const [m, setM] = useState(false);
  useEffect(() => setM(true), []);
  return m;
}

const RANGES = [
  { value: "7d", label: "7 days" },
  { value: "30d", label: "30 days" },
  { value: "90d", label: "90 days" },
];

/** Segmented 7/30/90-day control; keeps the choice in the URL (?timeRange=) like before. */
export function RangeTabs() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const current = searchParams.get("timeRange") || "7d";
  return (
    <div role="tablist" aria-label="Period" className="inline-flex rounded-lg bg-gray-100 p-0.5">
      {RANGES.map((r) => (
        <button
          key={r.value}
          role="tab"
          aria-selected={current === r.value}
          onClick={() => {
            const params = new URLSearchParams(searchParams.toString());
            params.set("timeRange", r.value);
            router.push(`?${params.toString()}`, { scroll: false });
          }}
          className={cn(
            "rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
            current === r.value ? "bg-white text-gray-900 shadow-sm" : "text-gray-500 hover:text-gray-800"
          )}
        >
          {r.label}
        </button>
      ))}
    </div>
  );
}

export function SalesTrendChart({ data }: { data: SalesDataPoint[] }) {
  const mounted = useMounted();
  if (!mounted) return <Skeleton className="h-full w-full rounded-xl" />;
  if (data.length === 0 || data.every((d) => !d.total))
    return <EmptyState compact icon={<BarChart3 className="h-5 w-5" />} title="No sales in this period" description="Bills you ring up will show here." />;
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data} margin={{ top: 4, right: 4, left: 0, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke={CHART.grid} />
        <XAxis dataKey="date" tick={{ fontSize: 12, fill: CHART.axis }} axisLine={false} tickLine={false} minTickGap={12} />
        <YAxis tickFormatter={rupeesCompact} tick={{ fontSize: 12, fill: CHART.axis }} axisLine={false} tickLine={false} width={56} />
        <Tooltip cursor={{ fill: "rgb(33 27 24 / 0.04)" }} formatter={(v) => [rupees(Number(v)), "Sales"]} {...TOOLTIP_STYLE} />
        <Bar dataKey="total" fill={CHART.primary} radius={[4, 4, 0, 0]} maxBarSize={36} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function CategoryChart({ data }: { data: CategoryDataPoint[] }) {
  const mounted = useMounted();
  if (!mounted) return <Skeleton className="h-full w-full rounded-xl" />;
  if (data.length === 0)
    return <EmptyState compact icon={<PieChart className="h-5 w-5" />} title="No category sales yet" description="Sales are grouped by menu category." />;
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data} layout="vertical" margin={{ top: 0, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid horizontal={false} stroke={CHART.grid} />
        <XAxis type="number" tickFormatter={rupeesCompact} tick={{ fontSize: 12, fill: CHART.axis }} axisLine={false} tickLine={false} />
        <YAxis dataKey="name" type="category" tick={{ fontSize: 12, fill: CHART.axisStrong }} axisLine={false} tickLine={false} width={96} />
        <Tooltip cursor={{ fill: "rgb(33 27 24 / 0.04)" }} formatter={(v) => [rupees(Number(v)), "Sales"]} {...TOOLTIP_STYLE} />
        <Bar dataKey="value" fill={CHART.secondary} radius={[0, 4, 4, 0]} maxBarSize={22} />
      </BarChart>
    </ResponsiveContainer>
  );
}
