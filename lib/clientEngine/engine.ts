// lib/clientEngine/engine.ts
"use client";

import { PRODUCTS } from "@/lib/engine/catalog";
import { mulberry32, pick, chance, randInt, randFloat } from "./prng";
import type { Alert, AnalyticsEvent, DashboardSnapshot, EnginePublicState, KPI, Mode, SeriesPoint, Tops } from "./types";

const STORAGE_KEY = "rt_analytics_v1_session_state";
const MAX_RECENT = 30;

type Bucket = {
  tsSec: number;
  pageViews: number;
  addToCart: number;
  purchases: number;
  errors: number;
  signups: number;
  refunds: number;
  revenue: number;
  refundAmount: number;
  latencySum: number;
  latencyCount: number;

  users: string[];
  sessions: string[];

  pages: Record<string, number>;
  countries: Record<string, number>;
  referrers: Record<string, number>;
  devices: Record<string, number>;
  browsers: Record<string, number>;
  payments: Record<string, number>;
  productsRevenue: Record<string, number>;
  categoriesRevenue: Record<string, number>;
  productPurchases: Record<string, number>;
};

function emptyBucket(tsSec: number): Bucket {
  return {
    tsSec,
    pageViews: 0,
    addToCart: 0,
    purchases: 0,
    errors: 0,
    signups: 0,
    refunds: 0,
    revenue: 0,
    refundAmount: 0,
    latencySum: 0,
    latencyCount: 0,
    users: [],
    sessions: [],
    pages: {},
    countries: {},
    referrers: {},
    devices: {},
    browsers: {},
    payments: {},
    productsRevenue: {},
    categoriesRevenue: {},
    productPurchases: {},
  };
}

function inc(obj: Record<string, number>, k: string, by = 1) {
  obj[k] = (obj[k] || 0) + by;
}

function clamp01(n: number) {
  return Math.max(0, Math.min(1, n));
}

function round2(n: number) {
  return Math.round(n * 100) / 100;
}

function toSec(ms: number) {
  return Math.floor(ms / 1000);
}

function uuidLike(rng: () => number) {
  const s = () => Math.floor(rng() * 0xffffffff).toString(16).padStart(8, "0");
  return `${s()}-${s().slice(0, 4)}-${s().slice(0, 4)}-${s().slice(0, 4)}-${s()}${s().slice(0, 4)}`;
}

const COUNTRIES = [
  { code: "PK", cities: ["Lahore", "Karachi", "Islamabad", "Faisalabad"] },
  { code: "US", cities: ["Austin", "Seattle", "New York", "San Jose"] },
  { code: "AE", cities: ["Dubai", "Abu Dhabi", "Sharjah"] },
  { code: "GB", cities: ["London", "Manchester", "Birmingham"] },
  { code: "DE", cities: ["Berlin", "Munich", "Hamburg"] },
  { code: "FR", cities: ["Paris", "Lyon", "Marseille"] },
  { code: "CA", cities: ["Toronto", "Vancouver", "Montreal"] },
  { code: "AU", cities: ["Sydney", "Melbourne", "Brisbane"] },
] as const;

const DEVICES = ["mobile", "desktop", "tablet"] as const;
const BROWSERS = ["Chrome", "Safari", "Firefox", "Edge"] as const;
const REFERRERS = ["google", "direct", "facebook", "twitter", "email", "tiktok"] as const;
const SEGMENTS = ["new", "returning", "vip"] as const;
const PLANS = ["free", "pro", "enterprise"] as const;
const PAYMENT = ["card", "cod", "applepay", "googlepay"] as const;

function wave(x: number) {
  return 0.65 + 0.35 * Math.sin(x) * Math.sin(x * 0.5);
}

function topN(map: Record<string, number>, n: number): [string, number][] {
  return Object.entries(map).sort((a, b) => b[1] - a[1]).slice(0, n);
}

function toShare(map: Record<string, number>) {
  const entries = Object.entries(map);
  const total = entries.reduce((s, [, v]) => s + v, 0) || 1;
  return entries
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([k, v]) => ({ key: k, value: Math.round((v / total) * 1000) / 10 }));
}

export class ClientEngine {
  private startedAtMs = Date.now();
  private resetAtMs = this.startedAtMs;

  private seed = 1337;
  private lastTickMs = Date.now();

  private ratePerSec = 12;
  private mode: Mode = "normal";
  private modeUntilMs: number | null = null;

  private ringSize = 15 * 60; // 15 minutes at 1s buckets
  private ringStartSec = toSec(Date.now()) - (this.ringSize - 1);
  private lastSec = toSec(Date.now());
  private ring: Bucket[] = Array.from({ length: this.ringSize }, (_, i) => emptyBucket(this.ringStartSec + i));

  private recentEvents: AnalyticsEvent[] = [];
  private listeners = new Set<() => void>();

  private saveEveryMs = 2000;
  private lastSavedMs = 0;

  subscribe(fn: () => void) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private emit() {
    for (const fn of this.listeners) fn();
  }

  getState(): EnginePublicState {
    return {
      resetAtMs: this.resetAtMs,
      startedAtMs: this.startedAtMs,
      uptimeSec: Math.floor((Date.now() - this.startedAtMs) / 1000),
      config: { ratePerSec: this.ratePerSec, mode: this.mode, modeUntilMs: this.modeUntilMs },
    };
  }

  setRate(v: number) {
    this.ratePerSec = Math.max(2, Math.min(60, Math.floor(v)));
    this.emit();
  }

  setMode(m: Mode) {
    this.mode = m;
    const now = Date.now();
    if (m === "spike") this.modeUntilMs = now + 20_000;
    else if (m === "errorBurst") this.modeUntilMs = now + 15_000;
    else if (m === "trafficSurge") this.modeUntilMs = now + 30_000;
    else this.modeUntilMs = null;
    this.emit();
  }

  reset() {
    this.startedAtMs = Date.now();
    this.resetAtMs = this.startedAtMs;
    this.seed = 1337;
    this.lastTickMs = Date.now();
    this.recentEvents = [];
    this.ringStartSec = toSec(Date.now()) - (this.ringSize - 1);
    this.lastSec = toSec(Date.now());
    this.ring = Array.from({ length: this.ringSize }, (_, i) => emptyBucket(this.ringStartSec + i));
    sessionStorage.removeItem(STORAGE_KEY);
    this.emit();
  }

  private idx(tsSec: number) {
    return ((tsSec - this.ringStartSec) % this.ringSize + this.ringSize) % this.ringSize;
  }

  private rollTo(tsSec: number) {
    if (tsSec <= this.lastSec) return;
    for (let s = this.lastSec + 1; s <= tsSec; s++) {
      const i = this.idx(s);
      this.ring[i] = emptyBucket(s);
    }
    const minSec = tsSec - (this.ringSize - 1);
    if (minSec > this.ringStartSec) this.ringStartSec = minSec;
    this.lastSec = tsSec;
  }

  private ingest(ev: AnalyticsEvent) {
    const sec = toSec(ev.timestampMs);
    this.rollTo(sec);
    const i = this.idx(sec);
    if (this.ring[i].tsSec !== sec) this.ring[i] = emptyBucket(sec);
    const b = this.ring[i];

    if (b.users.length < 400) b.users.push(ev.userId);
    if (b.sessions.length < 400) b.sessions.push(ev.sessionId);

    inc(b.pages, ev.page, 1);
    inc(b.countries, ev.country, 1);
    inc(b.referrers, ev.referrer, 1);
    inc(b.devices, ev.device, 1);
    inc(b.browsers, ev.browser, 1);

    b.latencySum += ev.latencyMs;
    b.latencyCount += 1;

    if (ev.eventType === "page_view") b.pageViews += 1;
    if (ev.eventType === "add_to_cart") b.addToCart += 1;
    if (ev.eventType === "signup") b.signups += 1;
    if (ev.eventType === "error") b.errors += 1;

    if (ev.eventType === "purchase") {
      const amt = ev.amount ?? 0;
      b.purchases += 1;
      b.revenue += amt;
      if (ev.paymentMethod) inc(b.payments, ev.paymentMethod, 1);

      if (ev.productId) {
        inc(b.productsRevenue, ev.productId, amt);
        inc(b.productPurchases, ev.productId, 1);
        const prod = PRODUCTS.find((p) => p.id === ev.productId);
        if (prod) inc(b.categoriesRevenue, prod.category, amt);
      }
    }

    if (ev.eventType === "refund") {
      b.refunds += 1;
      const amt = ev.refundAmount ?? 0;
      b.refundAmount += amt;
    }

    this.recentEvents.unshift(ev);
    if (this.recentEvents.length > MAX_RECENT) this.recentEvents.pop();
  }

  private collect(lastSecs: number): Bucket[] {
    const end = this.lastSec;
    const start = end - (lastSecs - 1);
    const out: Bucket[] = [];
    for (let s = start; s <= end; s++) {
      if (s < this.ringStartSec) continue;
      const b = this.ring[this.idx(s)];
      if (b.tsSec === s) out.push(b);
    }
    return out;
  }

  private getKPIs(secs: number): KPI {
    const buckets = this.collect(secs);
    let revenue = 0,
      purchases = 0,
      pageViews = 0,
      addToCart = 0,
      errors = 0,
      signups = 0,
      refunds = 0,
      refundAmount = 0;
    let latSum = 0,
      latN = 0;

    const users = new Set<string>();
    const sessions = new Set<string>();

    for (const b of buckets) {
      revenue += b.revenue;
      purchases += b.purchases;
      pageViews += b.pageViews;
      addToCart += b.addToCart;
      errors += b.errors;
      signups += b.signups;
      refunds += b.refunds;
      refundAmount += b.refundAmount;
      latSum += b.latencySum;
      latN += b.latencyCount;

      for (const u of b.users) users.add(u);
      for (const s of b.sessions) sessions.add(s);
    }

    const minutes = secs / 60;
    const revenuePerMin = revenue / minutes;
    const purchasesPerMin = purchases / minutes;

    const conversionRate = sessions.size ? purchases / sessions.size : 0;
    const addToCartRate = pageViews ? addToCart / pageViews : 0;
    const totalEvents = pageViews + addToCart + purchases + signups + refunds + errors;
    const errorRate = totalEvents ? errors / totalEvents : 0;
    const avgLatencyMs = latN ? latSum / latN : 0;
    const refundRate = purchases ? refunds / purchases : 0;

    return {
      activeUsers: users.size,
      revenuePerMin: round2(revenuePerMin),
      purchasesPerMin: round2(purchasesPerMin),
      conversionRate: clamp01(conversionRate),
      addToCartRate: clamp01(addToCartRate),
      errorRate: clamp01(errorRate),
      avgLatencyMs: Math.round(avgLatencyMs),
      refundRate: clamp01(refundRate),
    };
  }

  private getTops(secs: number): Tops {
    const buckets = this.collect(secs);

    const pages: Record<string, number> = {};
    const countries: Record<string, number> = {};
    const referrers: Record<string, number> = {};
    const devices: Record<string, number> = {};
    const browsers: Record<string, number> = {};
    const payments: Record<string, number> = {};
    const productsRevenue: Record<string, number> = {};
    const categoriesRevenue: Record<string, number> = {};
    const productPurchases: Record<string, number> = {};

    for (const b of buckets) {
      for (const [k, v] of Object.entries(b.pages)) inc(pages, k, v);
      for (const [k, v] of Object.entries(b.countries)) inc(countries, k, v);
      for (const [k, v] of Object.entries(b.referrers)) inc(referrers, k, v);
      for (const [k, v] of Object.entries(b.devices)) inc(devices, k, v);
      for (const [k, v] of Object.entries(b.browsers)) inc(browsers, k, v);
      for (const [k, v] of Object.entries(b.payments)) inc(payments, k, v);
      for (const [k, v] of Object.entries(b.productsRevenue)) inc(productsRevenue, k, v);
      for (const [k, v] of Object.entries(b.categoriesRevenue)) inc(categoriesRevenue, k, v);
      for (const [k, v] of Object.entries(b.productPurchases)) inc(productPurchases, k, v);
    }

    const topProducts = topN(productsRevenue, 10).map(([productId, revenue]) => {
      const prod = PRODUCTS.find((p) => p.id === productId);
      return {
        productId,
        name: prod?.name ?? productId,
        category: prod?.category ?? "Unknown",
        revenue: round2(revenue),
        purchases: productPurchases[productId] || 0,
      };
    });

    const topCategories = topN(categoriesRevenue, 10).map(([category, revenue]) => ({ category, revenue: round2(revenue) }));
    const topPages = topN(pages, 10).map(([page, views]) => ({ page, views }));
    const topCountries = topN(countries, 10).map(([country, users]) => ({ country, users }));
    const topReferrers = topN(referrers, 10).map(([referrer, sessions]) => ({ referrer, sessions }));

    return {
      topProducts,
      topCategories,
      topPages,
      topCountries,
      topReferrers,
      deviceSplit: toShare(devices),
      browserSplit: toShare(browsers),
      paymentSplit: toShare(payments),
    };
  }

  private getAlerts(): Alert[] {
    const now = Date.now();
    const alerts: Alert[] = [];

    const kpi60 = this.getKPIs(60);
    const kpi5m = this.getKPIs(300);

    if (kpi5m.revenuePerMin > 0 && kpi60.revenuePerMin > kpi5m.revenuePerMin * 1.8) {
      alerts.push({
        id: "rev-spike",
        type: "revenue_spike",
        severity: kpi60.revenuePerMin > kpi5m.revenuePerMin * 2.4 ? "critical" : "warn",
        message: `Revenue spike: $${kpi60.revenuePerMin.toFixed(0)}/min vs $${kpi5m.revenuePerMin.toFixed(0)}/min`,
        tsMs: now,
      });
    }

    const b10 = this.collect(10);
    let evCount = 0,
      errCount = 0;
    for (const b of b10) {
      errCount += b.errors;
      evCount += b.pageViews + b.addToCart + b.purchases + b.signups + b.refunds + b.errors;
    }
    const errRate10 = evCount ? errCount / evCount : 0;
    if (errRate10 > 0.03 && evCount > 25) {
      alerts.push({
        id: "err-burst",
        type: "error_burst",
        severity: errRate10 > 0.08 ? "critical" : "warn",
        message: `Error burst: ${(errRate10 * 100).toFixed(1)}% over last 10s`,
        tsMs: now,
      });
    }

    const b15 = this.collect(15);
    let latSum = 0,
      latN = 0;
    for (const b of b15) {
      latSum += b.latencySum;
      latN += b.latencyCount;
    }
    const latAvg = latN ? latSum / latN : 0;
    if (latAvg > 800 && latN > 25) {
      alerts.push({
        id: "lat-deg",
        type: "latency_degradation",
        severity: latAvg > 1200 ? "critical" : "warn",
        message: `Latency degradation: ${Math.round(latAvg)}ms avg over last 15s`,
        tsMs: now,
      });
    }

    return alerts;
  }

  private deriveSeries(raw: { tsSec: number; revenue: number; purchases: number; pageViews: number; errors: number; latencyMs: number }[]): SeriesPoint[] {
    const out: SeriesPoint[] = [];
    let cum = 0;

    for (let i = 0; i < raw.length; i++) {
      cum += raw[i].revenue;
      const w = 5;
      const a = Math.max(0, i - (w - 1));
      const slice = raw.slice(a, i + 1);
      const avg = (k: keyof (typeof raw)[number]) => slice.reduce((s, p) => s + (p[k] as number), 0) / slice.length;

      out.push({
        ...raw[i],
        revenueSmooth: round2(avg("revenue")),
        purchasesSmooth: round2(avg("purchases")),
        viewsSmooth: round2(avg("pageViews")),
        errorsSmooth: round2(avg("errors")),
        revenueCum: round2(cum),
      });
    }
    return out;
  }

  private makeEvent(tsMs: number, rng: () => number): AnalyticsEvent {
    const country = pick(rng, COUNTRIES);
    const city = pick(rng, country.cities);
    const device = pick(rng, DEVICES);
    const browser = pick(rng, BROWSERS);
    const referrer = pick(rng, REFERRERS);
    const userSegment = pick(rng, SEGMENTS);
    const plan = pick(rng, PLANS);

    const userId = `u${randInt(rng, 1, 6000)}`;
    const sessionId = `s${randInt(rng, 1, 12000)}`;

    const prod = pick(rng, PRODUCTS);
    const pagePool = ["/", "/search", `/product/${prod.id}`, "/cart", "/checkout"];
    const page = pick(rng, pagePool);

    let pError = 0.010;
    let pPurchase = 0.060;
    let pAdd = 0.090;
    let pSignup = 0.010;
    let pRefund = 0.004;

    if (this.mode === "spike") {
      pPurchase *= 3.0;
      pAdd *= 1.4;
    }
    if (this.mode === "errorBurst") {
      pError *= 6.0;
    }
    if (this.mode === "trafficSurge") {
      pPurchase *= 0.85;
      pAdd *= 0.95;
      pError *= 1.2;
    }

    let eventType: AnalyticsEvent["eventType"] = "page_view";
    if (chance(rng, pError)) eventType = "error";
    else if (chance(rng, pPurchase)) eventType = "purchase";
    else if (chance(rng, pAdd)) eventType = "add_to_cart";
    else if (chance(rng, pRefund)) eventType = "refund";
    else if (chance(rng, pSignup)) eventType = "signup";

    let latencyMs = Math.round(randFloat(rng, 90, 520));
    if (this.mode === "errorBurst") latencyMs *= 1.6;
    if (this.mode === "trafficSurge") latencyMs *= 1.2;
    if (chance(rng, 0.03)) latencyMs += randInt(rng, 400, 1200);

    const base: AnalyticsEvent = {
      eventId: uuidLike(rng),
      eventType,
      timestampMs: tsMs,
      userId,
      sessionId,
      country: country.code,
      city,
      device,
      browser,
      referrer,
      page,
      productId: page.startsWith("/product/") ? prod.id : chance(rng, 0.3) ? prod.id : undefined,
      latencyMs,
      userSegment,
      plan,
    };

    if (eventType === "purchase") {
      const itemsCount = randInt(rng, 1, 4);
      const jitter = randFloat(rng, 0.9, 1.18);
      let amount = prod.basePrice * itemsCount * jitter;
      if (userSegment === "vip") amount *= 1.12;
      if (plan === "enterprise") amount *= 1.08;
      if (this.mode === "spike") amount *= 1.18;

      base.amount = round2(amount);
      base.currency = "USD";
      base.itemsCount = itemsCount;
      base.paymentMethod = pick(rng, PAYMENT);
      base.couponUsed = chance(rng, 0.22);
      base.productId = prod.id;
    }

    if (eventType === "error") {
      const services = ["api", "checkout", "payments", "db"] as const;
      const statusPool = [400, 401, 403, 429, 500, 502, 503] as const;
      const messages = [
        "Timeout upstream",
        "Rate limit triggered",
        "Invalid session",
        "Payment gateway error",
        "Database unavailable",
        "Unexpected null reference",
      ] as const;

      base.service = pick(rng, services);
      base.statusCode = pick(rng, statusPool);
      base.message = pick(rng, messages);
    }

    if (eventType === "refund") {
      const jitter = randFloat(rng, 0.7, 1.05);
      base.refundAmount = round2(prod.basePrice * jitter);
      base.currency = "USD";
      base.productId = prod.id;
    }

    return base;
  }

  tick() {
    const now = Date.now();

    const rawElapsed = Math.max(0, now - this.lastTickMs);
    const elapsed = Math.min(rawElapsed, 1100);
    if (elapsed === 0) return;

    if (this.modeUntilMs && now >= this.modeUntilMs) {
      this.mode = "normal";
      this.modeUntilMs = null;
    }

    const baseRate = Math.max(2, Math.min(60, this.ratePerSec));
    const t = now / 1000;
    let rate = baseRate * (0.9 + 0.2 * wave(t / 12));
    if (this.mode === "trafficSurge") rate *= 2.0;
    if (this.mode === "spike") rate *= 1.25;

    const rng = mulberry32(this.seed ^ (Math.floor(this.lastTickMs / 1000) * 2654435761));

    const expected = (rate * elapsed) / 1000;
    let count = Math.max(1, Math.floor(expected + (rng() < expected % 1 ? 1 : 0)));

    const maxPerTick = Math.ceil(baseRate * 2);
    count = Math.min(count, maxPerTick);

    for (let i = 0; i < count; i++) {
      const ts = now - Math.floor((elapsed * (count - i)) / count);
      const ev = this.makeEvent(ts, rng);
      this.ingest(ev);
    }

    this.seed = (this.seed + count * 97) >>> 0;
    this.lastTickMs = now;

    if (now - this.lastSavedMs > this.saveEveryMs) {
      this.save();
      this.lastSavedMs = now;
    }

    this.emit();
  }

snapshot(windowSel: "60s" | "5m" | "15m"): DashboardSnapshot {
  const seriesSecs = windowSel === "15m" ? 900 : windowSel === "5m" ? 300 : 60;
  const topsSecs = windowSel === "15m" ? 900 : 300;

     const kpis = this.getKPIs(seriesSecs);

    const rawBuckets = this.collect(seriesSecs).map((b) => ({
      tsSec: b.tsSec,
      revenue: round2(b.revenue),
      purchases: b.purchases,
      pageViews: b.pageViews,
      errors: b.errors,
      latencyMs: b.latencyCount ? Math.round(b.latencySum / b.latencyCount) : 0,
    }));

    const series = this.deriveSeries(rawBuckets);
    const tops = this.getTops(topsSecs);
    const alerts = this.getAlerts();

    return {
      state: this.getState(),
      kpis,
      series,
      tops,
      events: this.recentEvents.slice(0, MAX_RECENT),
      alerts,
    };
  }

  save() {
    if (typeof sessionStorage === "undefined") return;
    const state = {
      startedAtMs: this.startedAtMs,
      resetAtMs: this.resetAtMs,
      seed: this.seed,
      lastTickMs: this.lastTickMs,
      ratePerSec: this.ratePerSec,
      mode: this.mode,
      modeUntilMs: this.modeUntilMs,
      ringSize: this.ringSize,
      ringStartSec: this.ringStartSec,
      lastSec: this.lastSec,
      ring: this.ring,
      recentEvents: this.recentEvents,
    };
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }

  restore() {
    if (typeof sessionStorage === "undefined") return;
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    try {
      const s = JSON.parse(raw);
      this.startedAtMs = s.startedAtMs ?? Date.now();
      this.resetAtMs = s.resetAtMs ?? this.startedAtMs;
      this.seed = s.seed ?? 1337;
      this.lastTickMs = s.lastTickMs ?? Date.now();
      this.ratePerSec = s.ratePerSec ?? 12;
      this.mode = s.mode ?? "normal";
      this.modeUntilMs = s.modeUntilMs ?? null;

      this.ringSize = s.ringSize ?? this.ringSize;
      this.ringStartSec = s.ringStartSec ?? this.ringStartSec;
      this.lastSec = s.lastSec ?? this.lastSec;

      this.ring = Array.isArray(s.ring) ? s.ring : this.ring;
      this.recentEvents = Array.isArray(s.recentEvents) ? s.recentEvents : [];
    } catch {
      sessionStorage.removeItem(STORAGE_KEY);
    }
  }
}

let _engine: ClientEngine | null = null;

export function getClientEngine() {
  const g = globalThis as typeof globalThis & { __rtAnalyticsEngine?: ClientEngine };
  if (g.__rtAnalyticsEngine) return g.__rtAnalyticsEngine;
  if (!_engine) {
    _engine = new ClientEngine();
    _engine.restore();
  }
  g.__rtAnalyticsEngine = _engine;
  return _engine;
}