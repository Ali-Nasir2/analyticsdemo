import { NextResponse } from "next/server";
import { ensureTick, triggerMode, setRate, resetEngine, getPublicState } from "@/lib/engine/state";
import type { Mode } from "@/lib/clientEngine/types";

export const runtime = "nodejs";

export async function POST(req: Request) {
  ensureTick();
  let body: any = {};
  try { body = await req.json(); } catch {}

  const mode = body?.mode as Mode | undefined;
  const ratePerSec = body?.ratePerSec as number | undefined;
  const reset = body?.reset as boolean | undefined;

  if (reset) resetEngine();
  if (typeof ratePerSec === "number" && Number.isFinite(ratePerSec)) setRate(ratePerSec);
  if (mode && ["normal","spike","errorBurst","trafficSurge"].includes(mode)) triggerMode(mode);

  ensureTick();
  return NextResponse.json({ ok: true, state: getPublicState() });
}
