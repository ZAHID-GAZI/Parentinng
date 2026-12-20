import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const dynamic = "force-dynamic";

export async function GET() {
  const version = process.env.APP_VERSION ?? "development";
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    return NextResponse.json({ version, database: "unavailable" }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }

  const supabase = createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false }
  });
  const { error } = await supabase.from("parent_profiles").select("id").limit(1);
  const status = error ? 503 : 200;
  return NextResponse.json(
    { version, database: error ? "unavailable" : "connected" },
    { status, headers: { "Cache-Control": "no-store" } }
  );
}
