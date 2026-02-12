"use client";
import { ResponsiveContainer, PieChart, Pie, Tooltip, Cell } from "recharts";

const PALETTE = [
  "rgb(var(--accent))",
  "rgb(158 98 255)",
  "rgb(var(--ok))",
  "rgb(var(--warn))",
  "rgb(var(--danger))",
  "rgb(255 255 255 / 0.35)",
];

export function Donut({ data }: { data: { key: string; value: number }[] }) {
  const clean = (data ?? []).slice(0, 6).map((d) => ({ name: d.key, value: d.value }));
  return (
    <div className="h-[240px]">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Tooltip contentStyle={{ background: "rgba(13,18,28,0.92)", border: "1px solid rgba(38,48,72,0.9)", borderRadius: 12 }} />
          <Pie data={clean} dataKey="value" nameKey="name" innerRadius={58} outerRadius={88} paddingAngle={2}>
            {clean.map((_, i) => <Cell key={i} fill={PALETTE[i % PALETTE.length]} />)}
          </Pie>
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}
