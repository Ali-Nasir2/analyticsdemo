import { NextResponse } from "next/server";
import { ensureTick, getAlerts, getPublicState } from "@/lib/engine/state";

export const runtime = "nodejs";

export async function GET() {
  ensureTick();
  const alerts = getAlerts();
  return NextResponse.json({ alerts, state: getPublicState() });
}
