import { NextResponse } from "next/server";
import { ensureTick } from "@/lib/engine/state";

export const runtime = "nodejs";

export async function GET() {
  ensureTick();
  return NextResponse.json({ ok: true, ts: Date.now() });
}
