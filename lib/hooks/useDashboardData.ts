// lib/hooks/useDashboardData.ts
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getClientEngine } from "@/lib/clientEngine/engine";
import type { DashboardSnapshot, Mode } from "@/lib/clientEngine/types";

export type WindowSel = "60s" | "5m" | "15m";

function hasRows(a: any[] | undefined | null) {
  return Array.isArray(a) && a.length > 0;
}

function mergeSeries(
  next: DashboardSnapshot["series"] = [],
  prev: DashboardSnapshot["series"] = [],
  maxPoints: number
) {
  const map = new Map<number, (typeof next)[number]>();
  for (const p of prev) map.set(p.tsSec, p);
  for (const p of next) map.set(p.tsSec, p);
  return Array.from(map.values()).sort((a, b) => a.tsSec - b.tsSec).slice(-maxPoints);
}

export function useDashboardData() {
  const [engine, setEngine] = useState<ReturnType<typeof getClientEngine> | null>(null);
  const [windowSel, setWindowSel] = useState<WindowSel>("60s");
  const [paused, setPaused] = useState(false);
  const [payload, setPayload] = useState<DashboardSnapshot | null>(null);

  const [status, setStatus] = useState<"updating" | "paused" | "offline">("offline");
  const dismissedAlerts = useRef<Set<string>>(new Set());
  const [hiddenPaused, setHiddenPaused] = useState(false);

  const lastGoodRef = useRef<DashboardSnapshot | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    setEngine(getClientEngine());
  }, []);

  useEffect(() => {
    const onVis = () => setHiddenPaused(document.hidden);
    onVis();
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  const refresh = useCallback(() => {
    if (!engine) return;

    const snap = engine.snapshot(windowSel);

    snap.alerts = (snap.alerts ?? []).filter((a) => !dismissedAlerts.current.has(a.id));

    const last = lastGoodRef.current;
    const maxPoints = windowSel === "15m" ? 900 : windowSel === "5m" ? 300 : 60;

    // ✅ merge series to avoid resets
    snap.series = mergeSeries(snap.series, last?.series ?? [], maxPoints);

    // ✅ tops fallback to prevent donut/bar blink
    if (!snap.tops) snap.tops = last?.tops ?? snap.tops;

    if (!hasRows(snap.tops?.topCountries) && hasRows(last?.tops?.topCountries))
      snap.tops!.topCountries = last!.tops!.topCountries;

    if (!hasRows(snap.tops?.deviceSplit) && hasRows(last?.tops?.deviceSplit))
      snap.tops!.deviceSplit = last!.tops!.deviceSplit;

    if (!hasRows(snap.tops?.paymentSplit) && hasRows(last?.tops?.paymentSplit))
      snap.tops!.paymentSplit = last!.tops!.paymentSplit;

    if (!hasRows(snap.tops?.topProducts) && hasRows(last?.tops?.topProducts))
      snap.tops!.topProducts = last!.tops!.topProducts;

    setPayload(snap);
    lastGoodRef.current = snap;
    setStatus("updating");
  }, [engine, windowSel]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  useEffect(() => {
    if (!engine) return;

    const actuallyPaused = paused || hiddenPaused;
    if (actuallyPaused) {
      setStatus("paused");
      return;
    }

    setStatus("updating");

    const tickId = setInterval(() => engine.tick(), 1000);
    const viewId = setInterval(() => refresh(), 1000);

    const unsub = engine.subscribe(() => {});

    return () => {
      clearInterval(tickId);
      clearInterval(viewId);
      unsub();
    };
  }, [paused, hiddenPaused, engine, refresh]);

  const control = useCallback(
    (body: any) => {
      if (!engine) return;
      if (body?.reset) {
        engine.reset();
        lastGoodRef.current = null;
        refresh();
        return;
      }
      if (typeof body?.ratePerSec === "number") engine.setRate(body.ratePerSec);

      const m = body?.mode as Mode | undefined;
      if (m && ["normal", "spike", "errorBurst", "trafficSurge"].includes(m)) engine.setMode(m);

      refresh();
    },
    [engine, refresh]
  );

  const dismissAlert = useCallback((id: string) => {
    dismissedAlerts.current.add(id);
    setPayload((p) => (p ? { ...p, alerts: p.alerts.filter((a) => a.id !== id) } : p));
  }, []);

  const rate = payload?.state?.config?.ratePerSec ?? 12;
  const mode = payload?.state?.config?.mode ?? "normal";

  return {
    payload,
    windowSel,
    setWindowSel,
    paused,
    setPaused,
    status,
    control,
    rate,
    setRate: (v: number) => control({ ratePerSec: v }),
    mode,
    dismissAlert,
  };
}