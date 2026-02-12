import type { AnalyticsEvent, Mode } from "../clientEngine/types";
import { mulberry32, pick, chance, randInt, randFloat } from "../clientEngine/prng";
import { PRODUCTS } from "./catalog";
import { uuidLike, clamp } from "./util";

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
  // soft minute-level seasonality
  return 0.65 + 0.35 * Math.sin(x) * Math.sin(x * 0.5);
}

export type GenConfig = { ratePerSec: number; mode: Mode; seed: number; modeUntilMs: number | null };

export function defaultConfig(): GenConfig {
  return { ratePerSec: 30, mode: "normal", seed: 1337, modeUntilMs: null };
}

export function setMode(cfg: GenConfig, mode: Mode, nowMs: number) {
  cfg.mode = mode;
  if (mode === "spike") cfg.modeUntilMs = nowMs + 20_000;
  else if (mode === "errorBurst") cfg.modeUntilMs = nowMs + 15_000;
  else if (mode === "trafficSurge") cfg.modeUntilMs = nowMs + 30_000;
  else cfg.modeUntilMs = null;
}

export function tickGenerate(cfg: GenConfig, nowMs: number, lastMs: number, emit: (e: AnalyticsEvent) => void) {
  // generate events for elapsed time since lastMs
  const elapsedMs = Math.max(0, nowMs - lastMs);
  if (elapsedMs === 0) return;

  // auto revert mode when expired
  if (cfg.modeUntilMs && nowMs >= cfg.modeUntilMs) setMode(cfg, "normal", nowMs);

  const rng = mulberry32(cfg.seed ^ (Math.floor(lastMs / 1000) * 2654435761));
  const baseRate = clamp(cfg.ratePerSec, 1, 200);

  // adjust rate with waves + modes
  const t = nowMs / 1000;
  let rate = baseRate * (0.8 + 0.4 * wave(t / 12));
  if (cfg.mode === "trafficSurge") rate *= 2.2;
  if (cfg.mode === "spike") rate *= 1.4;

  // events count for elapsed
  const expected = (rate * elapsedMs) / 1000;
  const count = Math.max(1, Math.floor(expected + (rng() < (expected % 1) ? 1 : 0)));

  for (let i = 0; i < count; i++) {
    emit(makeEvent(cfg, nowMs - Math.floor((elapsedMs * (count - i)) / count), rng));
  }

  // update seed to keep sequence moving
  cfg.seed = (cfg.seed + count * 97) >>> 0;
}

function makeEvent(cfg: GenConfig, tsMs: number, rng: () => number): AnalyticsEvent {
  const country = pick(rng, COUNTRIES);
  const city = pick(rng, country.cities);
  const device = pick(rng, DEVICES);
  const browser = pick(rng, BROWSERS);
  const referrer = pick(rng, REFERRERS);
  const userSegment = pick(rng, SEGMENTS);
  const plan = pick(rng, PLANS);

  // user/session ids (semi-stable)
  const userId = `u${randInt(rng, 1, 4200)}`;
  const sessionId = `s${randInt(rng, 1, 8800)}`;

  // pages
  const prod = pick(rng, PRODUCTS);
  const pagePool = [
    "/",
    "/search",
    `/product/${prod.id}`,
    "/cart",
    "/checkout",
  ];
  const page = pick(rng, pagePool);

  // base probabilities
  let pError = 0.012;
  let pPurchase = 0.028;
  let pAdd = 0.075;
  let pSignup = 0.010;
  let pRefund = 0.004;

  if (cfg.mode === "spike") { pPurchase *= 3.0; pAdd *= 1.4; }
  if (cfg.mode === "errorBurst") { pError *= 6.0; }
  if (cfg.mode === "trafficSurge") { pPurchase *= 0.85; pAdd *= 0.95; pError *= 1.2; }

  // eventType selection
  let eventType: any = "page_view";
  if (chance(rng, pError)) eventType = "error";
  else if (chance(rng, pPurchase)) eventType = "purchase";
  else if (chance(rng, pAdd)) eventType = "add_to_cart";
  else if (chance(rng, pRefund)) eventType = "refund";
  else if (chance(rng, pSignup)) eventType = "signup";
  else eventType = "page_view";

  // latency
  let latencyMs = Math.round(randFloat(rng, 80, 520));
  if (cfg.mode === "errorBurst") latencyMs *= 1.6;
  if (cfg.mode === "trafficSurge") latencyMs *= 1.2;
  if (chance(rng, 0.03)) latencyMs += randInt(rng, 400, 1200); // occasional slow path

  const base: any = {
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
    productId: page.startsWith("/product/") ? prod.id : (chance(rng, 0.35) ? prod.id : undefined),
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
    if (cfg.mode === "spike") amount *= 1.18;
    amount = Math.round(amount * 100) / 100;

    return {
      ...base,
      eventType: "purchase",
      amount,
      currency: "USD",
      itemsCount,
      paymentMethod: pick(rng, PAYMENT),
      couponUsed: chance(rng, 0.22),
      productId: prod.id,
    };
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
    ];
    return {
      ...base,
      eventType: "error",
      service: pick(rng, services),
      statusCode: pick(rng, statusPool),
      message: pick(rng, messages),
    };
  }

  if (eventType === "refund") {
    const jitter = randFloat(rng, 0.7, 1.05);
    const amount = Math.round(prod.basePrice * jitter * 100) / 100;
    return { ...base, eventType: "refund", amount, currency: "USD", productId: prod.id };
  }

  if (eventType === "signup") {
    return { ...base, eventType: "signup" };
  }

  // page_view or add_to_cart
  return base;
}
