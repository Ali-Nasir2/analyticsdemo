import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Activity, DollarSign, ShoppingCart, Users, AlertTriangle, Timer } from "lucide-react";

function fmtPct(x: number) {
  return `${(x * 100).toFixed(1)}%`;
}

function fmt(n: number) {
  return new Intl.NumberFormat().format(n);
}

export function KPIsGrid({ kpis }: { kpis: any }) {
  const items = [
    { label: "Active Users", value: fmt(kpis?.activeUsers ?? 0), icon: <Users className="h-4 w-4" />, badge: "60s", tone: "muted" },
    { label: "Revenue / min", value: `$${(kpis?.revenuePerMin ?? 0).toFixed(0)}`, icon: <DollarSign className="h-4 w-4" />, badge: "rolling", tone: "accent" },
    { label: "Purchases / min", value: (kpis?.purchasesPerMin ?? 0).toFixed(0), icon: <ShoppingCart className="h-4 w-4" />, badge: "rolling", tone: "muted" },
    { label: "Conversion", value: fmtPct(kpis?.conversionRate ?? 0), icon: <Activity className="h-4 w-4" />, badge: "approx", tone: "muted" },
    { label: "Error Rate", value: fmtPct(kpis?.errorRate ?? 0), icon: <AlertTriangle className="h-4 w-4" />, badge: "live", tone: (kpis?.errorRate ?? 0) > 0.03 ? "warn" : "muted" },
    { label: "Avg Latency", value: `${kpis?.avgLatencyMs ?? 0}ms`, icon: <Timer className="h-4 w-4" />, badge: "60s", tone: (kpis?.avgLatencyMs ?? 0) > 800 ? "warn" : "muted" },
  ];

  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {items.map((it) => (
        <Card key={it.label} className="hover:shadow-glow transition">
          <CardHeader className="flex flex-row items-center justify-between">
            <div className="flex items-center gap-2 text-xs text-muted">
              {it.icon}
              <span>{it.label}</span>
            </div>
            <Badge tone={it.tone as any}>{it.badge}</Badge>
          </CardHeader>
          <CardContent className="pt-0">
            <div className="text-2xl font-semibold tracking-tight tabular-nums">{it.value}</div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
