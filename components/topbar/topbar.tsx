"use client";
import { motion } from "framer-motion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import { Slider } from "@/components/ui/slider";
import { Pause, Play, Zap, Flame, Signal, RotateCcw } from "lucide-react";
import type { WindowSel } from "@/lib/hooks/useDashboardData";

export function TopBar({
  status,
  windowSel,
  setWindowSel,
  paused,
  setPaused,
  rate,
  setRate,
  mode,
  control,
  resetAtMs,
}: {
  status: "updating" | "paused" | "offline";
  windowSel: WindowSel;
  setWindowSel: (w: WindowSel) => void;
  paused: boolean;
  setPaused: (p: boolean) => void;
  rate: number;
  setRate: (v: number) => void;
  mode: string;
  control: (body: any) => void;
  resetAtMs?: number;
}) {
  const tone = status === "updating" ? "ok" : status === "paused" ? "warn" : "danger";
  const label = status === "updating" ? "Updating" : status === "paused" ? "Paused" : "Offline";

  return (
    <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
      <div className="flex items-center justify-between gap-4">
        <div>
          <div className="text-lg font-semibold tracking-tight">Real-Time Analytics Dashboard</div>
          <div className="text-xs text-muted">
            Demo mode (in-memory). Data may reset on cold starts. {resetAtMs ? `Stream reset at ${new Date(resetAtMs).toLocaleTimeString()}` : ""}
          </div>
        </div>

        <Badge tone={tone as any} className="shrink-0">
          <span className="inline-flex items-center gap-2">
            <span className={`h-2 w-2 rounded-full ${status === "updating" ? "bg-ok" : status === "paused" ? "bg-warn" : "bg-danger"}`} />
            {label}
          </span>
        </Badge>
      </div>

      <motion.div
        initial={{ opacity: 0, y: -6 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-wrap items-center gap-2 justify-end"
      >
        <Segmented
          value={windowSel}
          onChange={setWindowSel}
          options={[
            { value: "60s", label: "60s" },
            { value: "5m", label: "5m" },
            { value: "15m", label: "15m" },
          ]}
        />

        <div className="hidden sm:flex items-center gap-2 rounded-xl2 border border-border/70 bg-white/3 px-3 py-1.5">
          <Signal className="h-4 w-4 text-muted" />
          <span className="text-xs text-muted">Rate</span>
          <Slider value={rate} min={5} max={120} step={1} onChange={setRate} />
        </div>

        <Button variant="ghost" onClick={() => setPaused(!paused)}>
          {paused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
          {paused ? "Resume" : "Pause"}
        </Button>

        <Button onClick={() => control({ mode: "spike" })}>
          <Zap className="h-4 w-4" />
          Inject Spike
        </Button>

        <Button variant="ghost" onClick={() => control({ mode: "errorBurst" })}>
          <Flame className="h-4 w-4" />
          Error Burst
        </Button>

        <Button variant="ghost" onClick={() => control({ mode: "trafficSurge" })}>
          <Signal className="h-4 w-4" />
          Traffic Surge
        </Button>

        <Button variant="danger" onClick={() => control({ reset: true })}>
          <RotateCcw className="h-4 w-4" />
          Reset
        </Button>

        <Badge tone="muted">mode: {mode}</Badge>
      </motion.div>
    </div>
  );
}
