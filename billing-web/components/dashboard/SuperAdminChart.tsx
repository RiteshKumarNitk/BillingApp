"use client";

import { CHART, TOOLTIP_STYLE } from "@/lib/ui/chartTheme";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";

const AXIS_TICK = { fontSize: 11, fill: CHART.axis };

// New cafes per day. A solid bar with a width cap, so a month with one or two sign-up days reads
// as a couple of bars rather than one block filling the card.
export default function SuperAdminChart({ growthData }: { growthData: { date: string; count: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={growthData} margin={{ top: 4, right: 4, left: 0, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke={CHART.grid} />
        <XAxis dataKey="date" tick={AXIS_TICK} axisLine={false} tickLine={false} />
        <YAxis tick={AXIS_TICK} axisLine={false} tickLine={false} allowDecimals={false} width={32} />
        <Tooltip formatter={(value) => [String(value), "New cafes"]} cursor={{ fill: CHART.grid, opacity: 0.6 }} {...TOOLTIP_STYLE} />
        <Bar dataKey="count" fill={CHART.primary} radius={[4, 4, 0, 0]} maxBarSize={32} />
      </BarChart>
    </ResponsiveContainer>
  );
}
