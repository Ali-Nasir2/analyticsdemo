// app/page.tsx
"use client";

import { motion } from "framer-motion";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { TopBar } from "@/components/topbar/topbar";
import { KPIsGrid } from "@/components/kpis/grid";
import { SeriesChart } from "@/components/charts/seriesChart";
import { SimpleBarChart } from "@/components/charts/barChart";
import { Donut } from "@/components/charts/donut";
import { TopProducts } from "@/components/tables/topProducts";
import { RecentEvents } from "@/components/tables/recentEvents";
import { AlertsPanel } from "@/components/alerts/panel";
import { useDashboardData } from "@/lib/hooks/useDashboardData";
import { Badge } from "@/components/ui/badge";

const fade = {
  hidden: { opacity: 0, y: 10 },
  show: { opacity: 1, y: 0 },
};

export default function Page() {
  const { payload, windowSel, setWindowSel, paused, setPaused, status, control, rate, setRate, mode, dismissAlert } =
    useDashboardData();

  const kpis = payload?.kpis;
  const series = payload?.series ?? [];
  const tops = payload?.tops;
  const events = payload?.events ?? [];
  const alerts = payload?.alerts ?? [];
  const resetAtMs = payload?.state?.resetAtMs;

  return (
    <div className="relative min-h-screen bg-grid noise">
      <div className="mx-auto max-w-[1280px] px-4 py-8">
        <TopBar
          status={status}
          windowSel={windowSel}
          setWindowSel={setWindowSel}
          paused={paused}
          setPaused={setPaused}
          rate={rate}
          setRate={setRate}
          mode={mode}
          control={control}
          resetAtMs={resetAtMs}
        />

        <div className="mt-6 grid gap-6">
          <motion.div variants={fade} initial="hidden" animate="show" transition={{ duration: 0.35 }}>
            <KPIsGrid kpis={kpis} />
          </motion.div>

          <motion.div variants={fade} initial="hidden" animate="show" transition={{ duration: 0.35, delay: 0.05 }}>
            <div className="grid gap-4 xl:grid-cols-3">
              <Card className="xl:col-span-2">
                <CardHeader className="flex items-center justify-between">
                  <div>
                    <div className="text-sm font-semibold">Revenue and Purchases</div>
                    <div className="text-xs text-muted">Stable series (moving average)</div>
                  </div>
                  <Badge tone="accent">Live</Badge>
                </CardHeader>
                <CardContent className="pt-0">
                  <SeriesChart
                    data={series}
                    lines={[
                      { key: "revenueSmooth", name: "Revenue MA ($/s)" },
                      { key: "purchasesSmooth", name: "Purchases MA (/s)" },
                      { key: "revenueCum", name: "Revenue Cumulative ($)" },
                    ]}
                  />
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex items-center justify-between">
                  <div>
                    <div className="text-sm font-semibold">Latency</div>
                    <div className="text-xs text-muted">Avg latency per second</div>
                  </div>
                  <Badge tone={(kpis?.avgLatencyMs ?? 0) > 800 ? "warn" : "muted"}>{kpis?.avgLatencyMs ?? 0}ms</Badge>
                </CardHeader>
                <CardContent className="pt-0">
                  <SeriesChart data={series} lines={[{ key: "latencyMs", name: "Latency (ms)" }]} />
                </CardContent>
              </Card>
            </div>
          </motion.div>

          <motion.div variants={fade} initial="hidden" animate="show" transition={{ duration: 0.35, delay: 0.1 }}>
            <div className="grid gap-4 xl:grid-cols-3">
              <Card className="xl:col-span-2">
                <CardHeader className="flex items-center justify-between">
                  <div>
                    <div className="text-sm font-semibold">Traffic & Errors (Smoothed)</div>
                    <div className="text-xs text-muted">Views/errors MA (less jitter)</div>
                  </div>
                  <Badge tone={(kpis?.errorRate ?? 0) > 0.03 ? "warn" : "muted"}>
                    {((kpis?.errorRate ?? 0) * 100).toFixed(1)}%
                  </Badge>
                </CardHeader>
                <CardContent className="pt-0">
                  <SeriesChart
                    data={series}
                    lines={[
                      { key: "viewsSmooth", name: "Page Views MA (/s)" },
                      { key: "errorsSmooth", name: "Errors MA (/s)" },
                    ]}
                  />
                </CardContent>
              </Card>

              <AlertsPanel alerts={alerts} onDismiss={dismissAlert} />
            </div>
          </motion.div>

          <motion.div variants={fade} initial="hidden" animate="show" transition={{ duration: 0.35, delay: 0.15 }}>
            <div className="grid gap-4 xl:grid-cols-3">
              <Card>
                <CardHeader className="flex items-center justify-between">
                  <div>
                    <div className="text-sm font-semibold">Top Countries</div>
                    <div className="text-xs text-muted">Users share (session history)</div>
                  </div>
                  <Badge>Users</Badge>
                </CardHeader>
                <CardContent className="pt-0">
                  <SimpleBarChart data={tops?.topCountries ?? []} xKey="country" yKey="users" />
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex items-center justify-between">
                  <div>
                    <div className="text-sm font-semibold">Device Split</div>
                    <div className="text-xs text-muted">Percent share</div>
                  </div>
                  <Badge>Mix</Badge>
                </CardHeader>
                <CardContent className="pt-0">
                  <Donut data={tops?.deviceSplit ?? []} />
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex items-center justify-between">
                  <div>
                    <div className="text-sm font-semibold">Payment Split</div>
                    <div className="text-xs text-muted">Percent share</div>
                  </div>
                  <Badge>Payments</Badge>
                </CardHeader>
                <CardContent className="pt-0">
                  <Donut data={tops?.paymentSplit ?? []} />
                </CardContent>
              </Card>
            </div>
          </motion.div>

          <motion.div variants={fade} initial="hidden" animate="show" transition={{ duration: 0.35, delay: 0.2 }}>
            <div className="grid gap-4 xl:grid-cols-2">
              <TopProducts rows={tops?.topProducts ?? []} />
              <RecentEvents events={events} />
            </div>
          </motion.div>

          <div className="text-xs text-muted text-center pt-2">
            Session-based engine: refresh won’t wipe your “history” (it stays inside sessionStorage).
          </div>
        </div>
      </div>
    </div>
  );
}