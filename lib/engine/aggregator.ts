import type { AnalyticsEvent, KPI, SeriesPoint, Tops, Alert } from "../clientEngine/types";
import { inc, toSec } from "./util";
import { PRODUCTS } from "./catalog";

const MAX_USER_SAMPLE = 220;
const MAX_SESSION_SAMPLE = 220;

type WindowKey = "60s" | "5m" | "15m";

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
  userSample: string[];
  sessionSample: string[];
  pages: Record<string, number>;
  countries: Record<string, number>;
  referrers: Record<string, number>;
  devices: Record<string, number>;
  browsers: Record<string, number>;
  payments: Record<string, number>;
  productsRevenue: Record<string, number>;
  categoriesRevenue: Record<string, number>;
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
    userSample: [],
    sessionSample: [],
    pages: {},
    countries: {},
    referrers: {},
    devices: {},
    browsers: {},
    payments: {},
    productsRevenue: {},
    categoriesRevenue: {},
  };
}

export class Aggregator {
  private ring: Bucket[];
  private ringSize: number;
  private ringStartSec: number; // tsSec of ring[0]
  private lastSec: number;

  constructor(minutes: number) {
    this.ringSize = minutes * 60;
    const nowSec = toSec(Date.now());
    this.ringStartSec = nowSec - (this.ringSize - 1);
    this.lastSec = nowSec;
    this.ring = Array.from({ length: this.ringSize }, (_, i) => emptyBucket(this.ringStartSec + i));
  }

  private idx(tsSec: number): number {
    return ((tsSec - this.ringStartSec) % this.ringSize + this.ringSize) % this.ringSize;
  }

  private rollTo(tsSec: number) {
    if (tsSec <= this.lastSec) return;
    // advance second by second, resetting buckets as needed
    for (let s = this.lastSec + 1; s <= tsSec; s++) {
      const i = this.idx(s);
      this.ring[i] = emptyBucket(s);
    }
    // shift start forward if we advanced beyond ring
    const minSec = tsSec - (this.ringSize - 1);
    if (minSec > this.ringStartSec) this.ringStartSec = minSec;
    this.lastSec = tsSec;
  }

  ingest(ev: AnalyticsEvent) {
    const sec = toSec(ev.timestampMs);
    this.rollTo(sec);
    const i = this.idx(sec);
    const b = this.ring[i];
    if (b.tsSec !== sec) {
      // should not happen, but recover
      this.ring[i] = emptyBucket(sec);
    }
    const bucket = this.ring[i];

    // common
    if (bucket.userSample.length < MAX_USER_SAMPLE) bucket.userSample.push(ev.userId);
    if (bucket.sessionSample.length < MAX_SESSION_SAMPLE) bucket.sessionSample.push(ev.sessionId);
    inc(bucket.pages, ev.page, 1);
    inc(bucket.countries, ev.country, 1);
    inc(bucket.referrers, ev.referrer, 1);
    inc(bucket.devices, ev.device, 1);
    inc(bucket.browsers, ev.browser, 1);
    bucket.latencySum += ev.latencyMs;
    bucket.latencyCount += 1;

    switch (ev.eventType) {
      case "page_view":
        bucket.pageViews += 1;
        break;
      case "add_to_cart":
        bucket.addToCart += 1;
        break;
      case "purchase":
        bucket.purchases += 1;
        bucket.revenue += (ev.amount ?? 0);
        if (ev.paymentMethod) inc(bucket.payments, ev.paymentMethod, 1);
        if (ev.productId) {
          inc(bucket.productsRevenue, ev.productId, (ev.amount ?? 0));
          const prod = PRODUCTS.find(p => p.id === ev.productId);
          if (prod) inc(bucket.categoriesRevenue, prod.category, (ev.amount ?? 0));
        }
        break;
      case "error":
        bucket.errors += 1;
        break;
      case "signup":
        bucket.signups += 1;
        break;
      case "refund":
        bucket.refunds += 1;
        bucket.refundAmount += (ev.amount ?? 0);
        break;
    }
  }

  private rangeSecs(window: WindowKey): number {
    if (window === "60s") return 60;
    if (window === "5m") return 300;
    return 900;
  }

  private collect(window: WindowKey): Bucket[] {
    const secs = this.rangeSecs(window);
    const end = this.lastSec;
    const start = end - (secs - 1);
    const out: Bucket[] = [];
    for (let s = start; s <= end; s++) {
      if (s < this.ringStartSec) continue;
      const b = this.ring[this.idx(s)];
      if (b.tsSec === s) out.push(b);
    }
    return out;
  }

  getSeries(window: "60s" | "5m"): SeriesPoint[] {
    const buckets = this.collect(window);
    let revenueCum = 0;
    return buckets.map((b) => {
      revenueCum += b.revenue;
      return {
        tsSec: b.tsSec,
        revenue: round2(b.revenue),
        purchases: b.purchases,
        pageViews: b.pageViews,
        errors: b.errors,
        latencyMs: b.latencyCount ? Math.round(b.latencySum / b.latencyCount) : 0,
        revenueSmooth: round2(b.revenue),
        purchasesSmooth: b.purchases,
        viewsSmooth: b.pageViews,
        errorsSmooth: b.errors,
        revenueCum: round2(revenueCum),
      };
    });
  }

  getKPIs(window: "60s" | "5m"): KPI {
    const buckets = this.collect(window);
    const secs = this.rangeSecs(window);
    let revenue = 0, purchases = 0, pageViews = 0, addToCart = 0, errors = 0, signups = 0, refunds = 0, refundAmount = 0;
    let latencySum = 0, latencyCount = 0;
    const users = new Set<string>();
    const sessions = new Set<string>();
    const userCap = 5000;
    const sessionCap = 5000;

    for (const b of buckets) {
      revenue += b.revenue;
      purchases += b.purchases;
      pageViews += b.pageViews;
      addToCart += b.addToCart;
      errors += b.errors;
      signups += b.signups;
      refunds += b.refunds;
      refundAmount += b.refundAmount;
      latencySum += b.latencySum;
      latencyCount += b.latencyCount;

      for (const u of b.userSample) { users.add(u); if (users.size >= userCap) break; }
      for (const s of b.sessionSample) { sessions.add(s); if (sessions.size >= sessionCap) break; }
    }

    const minutes = secs / 60;
    const revenuePerMin = revenue / minutes;
    const purchasesPerMin = purchases / minutes;
    const conversionRate = sessions.size ? purchases / sessions.size : 0;
    const addToCartRate = pageViews ? addToCart / pageViews : 0;
    const errorRate = (pageViews + addToCart + purchases + signups + refunds) ? errors / (pageViews + addToCart + purchases + signups + refunds) : 0;
    const avgLatencyMs = latencyCount ? latencySum / latencyCount : 0;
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

  getTops(window: "5m" | "15m"): Tops {
    const buckets = this.collect(window);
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
      mergeSum(pages, b.pages);
      mergeSum(countries, b.countries);
      mergeSum(referrers, b.referrers);
      mergeSum(devices, b.devices);
      mergeSum(browsers, b.browsers);
      mergeSum(payments, b.payments);
      mergeSum(productsRevenue, b.productsRevenue);
      mergeSum(categoriesRevenue, b.categoriesRevenue);

      // approximate purchases per product: if product has revenue, infer purchase count from revenue / basePrice-ish
      // but better: track purchases count from payments is not per product; keep rough estimate:
      // We'll increment once for each revenue key present per bucket proportionally. It's fine for demo.
      for (const pid of Object.keys(b.productsRevenue)) productPurchases[pid] = (productPurchases[pid] || 0) + Math.max(1, Math.round(b.productsRevenue[pid] / (PRODUCTS.find(p=>p.id===pid)?.basePrice || 100)));
    }

    const topProducts = topN(productsRevenue, 8).map(([productId, revenue]) => {
      const prod = PRODUCTS.find(p => p.id === productId);
      return {
        productId,
        name: prod?.name ?? productId,
        category: prod?.category ?? "Unknown",
        revenue: round2(revenue),
        purchases: productPurchases[productId] || 0,
      };
    });

    const topCategories = topN(categoriesRevenue, 8).map(([category, revenue]) => ({ category, revenue: round2(revenue) }));
    const topPages = topN(pages, 8).map(([page, views]) => ({ page, views }));
    const topCountries = topN(countries, 8).map(([country, users]) => ({ country, users }));
    const topReferrers = topN(referrers, 8).map(([referrer, sessions]) => ({ referrer, sessions }));
    const deviceSplit = toShare(devices);
    const browserSplit = toShare(browsers);
    const paymentSplit = toShare(payments);

    return { topProducts, topCategories, topPages, topCountries, topReferrers, deviceSplit, browserSplit, paymentSplit };
  }

  getAlerts(): Alert[] {
    const nowMs = Date.now();
    const alerts: Alert[] = [];

    const kpi60 = this.getKPIs("60s");
    const kpi5m = this.getKPIs("5m");

    // revenue spike: compare current 60s revenue/min to 5m avg revenue/min
    if (kpi5m.revenuePerMin > 0 && kpi60.revenuePerMin > kpi5m.revenuePerMin * 1.8) {
      alerts.push({
        id: "rev-spike",
        type: "revenue_spike",
        severity: kpi60.revenuePerMin > kpi5m.revenuePerMin * 2.4 ? "critical" : "warn",
        message: `Revenue spike detected: $${kpi60.revenuePerMin.toFixed(0)}/min vs baseline $${kpi5m.revenuePerMin.toFixed(0)}/min`,
        tsMs: nowMs,
      });
    }

    // error burst: last 10 seconds error rate > 3%
    const buckets10 = this.collect("60s").slice(-10);
    let evCount = 0, errCount = 0;
    for (const b of buckets10) {
      errCount += b.errors;
      evCount += b.pageViews + b.addToCart + b.purchases + b.signups + b.refunds + b.errors;
    }
    const errRate10 = evCount ? errCount / evCount : 0;
    if (errRate10 > 0.03 && evCount > 30) {
      alerts.push({
        id: "err-burst",
        type: "error_burst",
        severity: errRate10 > 0.08 ? "critical" : "warn",
        message: `Error burst: ${(errRate10 * 100).toFixed(1)}% over last 10s`,
        tsMs: nowMs,
      });
    }

    // latency degradation: last 15s avg latency > 800ms
    const buckets15 = this.collect("60s").slice(-15);
    let latSum = 0, latN = 0;
    for (const b of buckets15) {
      latSum += b.latencySum;
      latN += b.latencyCount;
    }
    const latAvg = latN ? latSum / latN : 0;
    if (latAvg > 800 && latN > 30) {
      alerts.push({
        id: "lat-deg",
        type: "latency_degradation",
        severity: latAvg > 1200 ? "critical" : "warn",
        message: `Latency degradation: ${Math.round(latAvg)}ms avg over last 15s`,
        tsMs: nowMs,
      });
    }

    return alerts;
  }

  snapshot(windowSeries: "60s" | "5m", windowTops: "5m" | "15m") {
    return {
      kpis60: this.getKPIs("60s"),
      kpisWindow: this.getKPIs(windowSeries),
      series: this.getSeries(windowSeries),
      tops: this.getTops(windowTops),
      alerts: this.getAlerts(),
    };
  }
}

function mergeSum(target: Record<string, number>, src: Record<string, number>) {
  for (const k of Object.keys(src)) target[k] = (target[k] || 0) + src[k];
}

function topN(map: Record<string, number>, n: number): [string, number][] {
  return Object.entries(map).sort((a,b) => b[1] - a[1]).slice(0, n);
}

function toShare(map: Record<string, number>): { key: string; value: number }[] {
  const entries = Object.entries(map);
  const total = entries.reduce((s, [,v]) => s + v, 0) || 1;
  return entries
    .sort((a,b) => b[1] - a[1])
    .slice(0, 6)
    .map(([k,v]) => ({ key: k, value: Math.round((v / total) * 1000) / 10 })); // %
}

function round2(n: number) {
  return Math.round(n * 100) / 100;
}

function clamp01(n: number) {
  return Math.max(0, Math.min(1, n));
}
