import type { AnalyticsEvent, Mode } from "../clientEngine/types";
import { Aggregator } from "./aggregator";
import { defaultConfig, setMode, tickGenerate, type GenConfig } from "./generator";
import { nowMs } from "./util";

export type EngineState = {
  resetAtMs: number;
  startedAtMs: number;
  lastTickMs: number;
  config: GenConfig;
  recentEvents: AnalyticsEvent[];
  agg: Aggregator;
};

const MAX_RECENT = 30;

function createState(): EngineState {
  const t = nowMs();
  return {
    resetAtMs: t,
    startedAtMs: t,
    lastTickMs: t,
    config: defaultConfig(),
    recentEvents: [],
    agg: new Aggregator(15),
  };
}

// Singleton for server environment
let _state: EngineState | null = null;

function getState(): EngineState {
  if (!_state) _state = createState();
  return _state;
}

export function ensureTick() {
  const s = getState();
  const now = nowMs();
  // generate based on elapsed time since last tick (serverless-friendly)
  tickGenerate(s.config, now, s.lastTickMs, (ev) => {
    s.agg.ingest(ev);
    s.recentEvents.unshift(ev);
    if (s.recentEvents.length > MAX_RECENT) s.recentEvents.pop();
  });
  s.lastTickMs = now;
}

export function resetEngine() {
  _state = createState();
}

export function setRate(ratePerSec: number) {
  const s = getState();
  s.config.ratePerSec = Math.max(1, Math.min(200, Math.floor(ratePerSec)));
}

export function triggerMode(mode: Mode) {
  const s = getState();
  setMode(s.config, mode, nowMs());
}

export function getPublicState() {
  const s = getState();
  return {
    resetAtMs: s.resetAtMs,
    startedAtMs: s.startedAtMs,
    uptimeSec: Math.floor((nowMs() - s.startedAtMs) / 1000),
    config: { ratePerSec: s.config.ratePerSec, mode: s.config.mode, modeUntilMs: s.config.modeUntilMs },
  };
}

export function getRecent(limit = 30) {
  const s = getState();
  return s.recentEvents.slice(0, limit);
}

export function getKPIs(window: "60s" | "5m") {
  const s = getState();
  return s.agg.getKPIs(window);
}

export function getSeries(window: "60s" | "5m") {
  const s = getState();
  return s.agg.getSeries(window);
}

export function getTops(window: "5m" | "15m") {
  const s = getState();
  return s.agg.getTops(window);
}

export function getAlerts() {
  const s = getState();
  return s.agg.getAlerts();
}
