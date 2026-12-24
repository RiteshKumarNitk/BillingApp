"use client";

import { CHART, SERIES, TOOLTIP_STYLE } from "@/lib/ui/chartTheme";
import { rupees2, rupeesCompact } from "@/lib/ui/format";
import {
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";

const AXIS_TICK = { fontSize: 11, fill: CHART.axis };

// Stored payment methods are enum values (CASH, UPI, CARD, …); show them the way people say them.
const METHOD_LABEL: Record<string, string> = { CASH: "Cash", UPI: "UPI", CARD: "Card", ONLINE: "Online", OTHER: "Other" };
const methodLabel = (m: string) => METHOD_LABEL[m] ?? m.charAt(0) + m.slice(1).toLowerCase();

export function PeakHoursChart({ data }: { data: { label: string; total: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data} margin={{ top: 4, right: 4, left: 0, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke={CHART.grid} />
        <XAxis dataKey="label" tick={AXIS_TICK} axisLine={false} tickLine={false} interval={2} />
        <YAxis tickFormatter={rupeesCompact} tick={AXIS_TICK} axisLine={false} tickLine={false} width={48} />
        <Tooltip formatter={(value) => [rupees2(Number(value)), "Sales"]} cursor={{ fill: CHART.grid, opacity: 0.6 }} {...TOOLTIP_STYLE} />
        <Bar dataKey="total" fill={CHART.primary} radius={[4, 4, 0, 0]} maxBarSize={28} />
      </BarChart>
    </ResponsiveContainer>
  );
}

// A donut, not a pie: payment mix is a part-to-whole of at most a handful of methods, and the exact
// amounts and shares are in the table under the chart, so the chart only needs to show the split.
export function PaymentMethodChart({ data }: { data: { method: string; total: number }[] }) {
  // Biggest first, the same order as the table under the chart, so slot colours line up with it.
  const rows = data.map((d) => ({ ...d, label: methodLabel(d.method) })).sort((a, b) => b.total - a.total);
  return (
    <ResponsiveContainer width="100%" height="100%">
      <PieChart>
        <Pie
          data={rows}
          dataKey="total"
          nameKey="label"
          cx="50%"
          cy="45%"
          innerRadius="55%"
          outerRadius="80%"
          paddingAngle={1}
          stroke="#fff"
          strokeWidth={2}
          isAnimationActive={false}
        >
          {rows.map((row, index) => (
            <Cell key={row.method} fill={SERIES[index]} />
          ))}
        </Pie>
        <Tooltip formatter={(value, name) => [rupees2(Number(value)), String(name)]} {...TOOLTIP_STYLE} />
        <Legend
          iconType="circle"
          iconSize={8}
          wrapperStyle={{ fontSize: 12 }}
          formatter={(value) => <span style={{ color: CHART.axisStrong }}>{value}</span>}
        />
      </PieChart>
    </ResponsiveContainer>
  );
}

export function FullCategoryChart({ data }: { data: { name: string; value: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data} layout="vertical" margin={{ top: 0, right: 12, left: 0, bottom: 0 }}>
        <CartesianGrid horizontal={false} stroke={CHART.grid} />
        <XAxis type="number" tickFormatter={rupeesCompact} tick={AXIS_TICK} axisLine={false} tickLine={false} />
        <YAxis dataKey="name" type="category" tick={{ fontSize: 12, fill: CHART.axisStrong }} axisLine={false} tickLine={false} width={110} />
        <Tooltip formatter={(value) => [rupees2(Number(value)), "Sales"]} cursor={{ fill: CHART.grid, opacity: 0.6 }} {...TOOLTIP_STYLE} />
        <Bar dataKey="value" fill={CHART.secondary} radius={[0, 4, 4, 0]} barSize={20} />
      </BarChart>
    </ResponsiveContainer>
  );
}
