"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { CHART, TOOLTIP_STYLE } from "@/lib/ui/chartTheme";

export function CustomerGrowthChart({ data }: { data: { date: string; count: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data} margin={{ top: 4, right: 4, left: 0, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke={CHART.grid} />
        <XAxis dataKey="date" tick={{ fontSize: 12, fill: CHART.axis }} axisLine={false} tickLine={false} minTickGap={12} />
        <YAxis tick={{ fontSize: 12, fill: CHART.axis }} axisLine={false} tickLine={false} allowDecimals={false} width={32} />
        <Tooltip cursor={{ fill: "rgb(33 27 24 / 0.04)" }} formatter={(v) => [v, "New customers"]} {...TOOLTIP_STYLE} />
        <Bar dataKey="count" fill={CHART.primary} radius={[4, 4, 0, 0]} maxBarSize={28} />
      </BarChart>
    </ResponsiveContainer>
  );
}
