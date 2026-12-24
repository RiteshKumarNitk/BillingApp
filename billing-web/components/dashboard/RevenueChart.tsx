"use client";

import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { CHART, TOOLTIP_STYLE } from "@/lib/ui/chartTheme";
import { rupees, rupeesCompact } from "@/lib/ui/format";

// A single money series over time (revenue, profit, GST). 2px line, markers only on hover.
export default function RevenueChart({ data, label = "Revenue", color = CHART.primary }: { data: { date: string; revenue: number }[]; label?: string; color?: string }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <LineChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke={CHART.grid} />
        <XAxis dataKey="date" tick={{ fontSize: 12, fill: CHART.axis }} axisLine={false} tickLine={false} minTickGap={12} />
        <YAxis tick={{ fontSize: 12, fill: CHART.axis }} axisLine={false} tickLine={false} tickFormatter={rupeesCompact} width={56} />
        <Tooltip cursor={{ stroke: CHART.axis, strokeDasharray: "3 3" }} formatter={(v) => [rupees(Number(v)), label]} {...TOOLTIP_STYLE} />
        <Line type="monotone" dataKey="revenue" stroke={color} strokeWidth={2} dot={false} activeDot={{ r: 5, fill: color, stroke: "#fff", strokeWidth: 2 }} />
      </LineChart>
    </ResponsiveContainer>
  );
}
