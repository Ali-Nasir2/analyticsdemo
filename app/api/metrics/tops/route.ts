import { NextResponse } from "next/server";
import { ensureTick, getTops, getPublicState } from "@/lib/engine/state";

export const runtime = "nodejs";

export async function GET(req: Request) {
  ensureTick();
  const { searchParams } = new URL(req.url);
  const window = (searchParams.get("window") ?? "5m") as "5m" | "15m";
  const win = window === "15m" ? "15m" : "5m";
  const tops = getTops(win);
  return NextResponse.json({ window: win, tops, state: getPublicState() });
}
