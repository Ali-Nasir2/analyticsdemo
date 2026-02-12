import { NextResponse } from "next/server";
import { ensureTick, getSeries, getPublicState } from "@/lib/engine/state";

export const runtime = "nodejs";

export async function GET(req: Request) {
  ensureTick();
  const { searchParams } = new URL(req.url);
  const window = (searchParams.get("window") ?? "60s") as "60s" | "5m";
  const win = window === "5m" ? "5m" : "60s";
  const series = getSeries(win);
  return NextResponse.json({ window: win, series, state: getPublicState() });
}
