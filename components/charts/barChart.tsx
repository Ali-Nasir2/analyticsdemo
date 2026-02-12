"use client";
import { ResponsiveContainer, BarChart, Bar, CartesianGrid, XAxis, YAxis, Tooltip } from "recharts";

export function SimpleBarChart({ data, xKey="country", yKey="users" }: { data: any[]; xKey?: string; yKey?: string }) {
  return (
    <div className="h-[240px]">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 16, bottom: 0, left: 0 }}>
          <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
          <XAxis dataKey={xKey} stroke="rgba(255,255,255,0.35)" tick={{ fontSize: 11 }} />
          <YAxis stroke="rgba(255,255,255,0.35)" tick={{ fontSize: 11 }} width={42} />
          <Tooltip contentStyle={{ background: "rgba(13,18,28,0.92)", border: "1px solid rgba(38,48,72,0.9)", borderRadius: 12 }} />
          <Bar dataKey={yKey} fill={"rgb(var(--accent))"} radius={[10,10,0,0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
