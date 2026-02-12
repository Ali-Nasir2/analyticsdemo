export function uuidLike(rng: () => number): string {
  // Not a full UUID, but unique enough for demo
  const s = () => Math.floor(rng() * 0xffffffff).toString(16).padStart(8, "0");
  return `${s()}-${s().slice(0,4)}-${s().slice(0,4)}-${s().slice(0,4)}-${s()}${s().slice(0,4)}`;
}

export function clamp(n: number, a: number, b: number) {
  return Math.max(a, Math.min(b, n));
}

export function inc(obj: Record<string, number>, key: string, by = 1) {
  obj[key] = (obj[key] || 0) + by;
}

export function nowMs() {
  return Date.now();
}

export function toSec(ms: number) {
  return Math.floor(ms / 1000);
}
