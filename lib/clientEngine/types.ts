// lib/clientEngine/types.ts
export type Mode = "normal" | "spike" | "errorBurst" | "trafficSurge";

export type EventType = "page_view" | "add_to_cart" | "purchase" | "error" | "signup" | "refund";

export type AnalyticsEvent = {
  eventId: string;
  eventType: EventType;
  timestampMs: number;
  userId: string;
  sessionId: string;
  country: string;
  city: string;
  device: "mobile" | "desktop" | "tablet";
  browser: "Chrome" | "Safari" | "Firefox" | "Edge";
  referrer: "google" | "direct" | "facebook" | "twitter" | "email" | "tiktok";
  page: string;
  productId?: string;
  latencyMs: number;
  userSegment: "new" | "returning" | "vip";
  plan: "free" | "pro" | "enterprise";

  // purchase
  amount?: number;
  currency?: "USD";
  itemsCount?: number;
  paymentMethod?: "card" | "cod" | "applepay" | "googlepay";
  couponUsed?: boolean;

  // error
  service?: "api" | "checkout" | "payments" | "db";
  statusCode?: 400 | 401 | 403 | 429 | 500 | 502 | 503;
  message?: string;

  // refund
  refundAmount?: number;
};

export type KPI = {
  activeUsers: number;
  revenuePerMin: number;
  purchasesPerMin: number;
  conversionRate: number;
  addToCartRate: number;
  errorRate: number;
  avgLatencyMs: number;
  refundRate: number;
};

export type SeriesPoint = {
  tsSec: number;
  revenue: number;
  purchases: number;
  pageViews: number;
  errors: number;
  latencyMs: number;

  // derived (smoothed / stable charts)
  revenueSmooth: number;
  purchasesSmooth: number;
  viewsSmooth: number;
  errorsSmooth: number;
  revenueCum: number;
};

export type Alert = {
  id: string;
  type: "revenue_spike" | "error_burst" | "latency_degradation";
  severity: "info" | "warn" | "critical";
  message: string;
  tsMs: number;
};

export type Tops = {
  topProducts: { productId: string; name: string; category: string; revenue: number; purchases: number }[];
  topCategories: { category: string; revenue: number }[];
  topPages: { page: string; views: number }[];
  topCountries: { country: string; users: number }[];
  topReferrers: { referrer: string; sessions: number }[];
  deviceSplit: { key: string; value: number }[];
  browserSplit: { key: string; value: number }[];
  paymentSplit: { key: string; value: number }[];
};

export type EnginePublicState = {
  resetAtMs: number;
  startedAtMs: number;
  uptimeSec: number;
  config: { ratePerSec: number; mode: Mode; modeUntilMs: number | null };
};

export type DashboardSnapshot = {
  state: EnginePublicState;
  kpis: KPI;
  series: SeriesPoint[];
  tops: Tops;
  events: AnalyticsEvent[];
  alerts: Alert[];
};