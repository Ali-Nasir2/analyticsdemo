"use client";
import { ResponsiveContainer, LineChart, Line, CartesianGrid, XAxis, YAxis, Tooltip, Legend } from "recharts";

function fmtTime(tsSec: number) {
  const d = new Date(tsSec * 1000);
  return d.toLocaleTimeString(undefined, { minute: "2-digit", second: "2-digit" });
}

export function SeriesChart({
  data,
  lines,
  yLabel,
}: {
  data: any[];
  lines: { key: string; name: string }[];
  yLabel?: string;
}) {
  const stroke1 = "rgb(var(--accent))";
  const stroke2 = "rgb(158 98 255)";
  const stroke3 = "rgb(var(--ok))";
  const strokes = [stroke1, stroke2, stroke3];

  return (
    <div className="h-[240px]">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 10, right: 16, bottom: 0, left: 0 }}>
          <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
          <XAxis dataKey="tsSec" tickFormatter={fmtTime} stroke="rgba(255,255,255,0.35)" tick={{ fontSize: 11 }} />
          <YAxis stroke="rgba(255,255,255,0.35)" tick={{ fontSize: 11 }} width={42} label={yLabel ? { value: yLabel, angle: -90, position: "insideLeft", fill: "rgba(255,255,255,0.35)", fontSize: 11 } : undefined} />
          <Tooltip contentStyle={{ background: "rgba(13,18,28,0.92)", border: "1px solid rgba(38,48,72,0.9)", borderRadius: 12 }} labelFormatter={(v) => fmtTime(Number(v))} />
          <Legend wrapperStyle={{ fontSize: 11, opacity: 0.9 }} />
          {lines.map((l, idx) => (
            <Line key={l.key} type="monotone" dataKey={l.key} name={l.name} stroke={strokes[idx % strokes.length]} strokeWidth={2} dot={false} />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
