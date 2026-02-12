import { NextResponse } from "next/server";
import { ensureTick, getPublicState } from "@/lib/engine/state";

export const runtime = "nodejs";

export async function GET() {
  ensureTick();
  return NextResponse.json(getPublicState());
}
