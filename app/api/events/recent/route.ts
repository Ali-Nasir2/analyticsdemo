import { NextResponse } from "next/server";
import { ensureTick, getRecent, getPublicState } from "@/lib/engine/state";

export const runtime = "nodejs";

export async function GET(req: Request) {
  ensureTick();
  const { searchParams } = new URL(req.url);
  const limit = Math.max(1, Math.min(50, Number(searchParams.get("limit") ?? 30)));
  const events = getRecent(limit);
  return NextResponse.json({ events, state: getPublicState() });
}
