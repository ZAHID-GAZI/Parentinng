import { NextRequest, NextResponse } from "next/server";
import { createServiceSupabaseClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret || request.headers.get("authorization") !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const service = createServiceSupabaseClient();
  const { data, error } = await service.rpc("fnm_purge_expired_notifications");
  if (error) return NextResponse.json({ error: "Retention cleanup failed." }, { status: 500 });
  return NextResponse.json({ purged: data ?? 0 });
}
