import { randomBytes, createHash } from "crypto";
import QRCode from "qrcode";
import { NextRequest, NextResponse } from "next/server";
import { PAIRING_CONFIG } from "@/lib/config";
import { createServiceSupabaseClient, getAuthenticatedParent } from "@/lib/supabase/server";
import { PairingCreateSchema } from "@/lib/validation";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const auth = await getAuthenticatedParent(request);
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { data, error } = await auth.supabase
    .from("child_devices")
    .select("id,name,display_id,labels,last_heartbeat_at,last_sync_at,sync_in_progress,notification_permission_missing,session_expired")
    .eq("parent_id", auth.userId)
    .eq("active", true)
    .order("created_at", { ascending: false });

  if (error) return NextResponse.json({ error: "Could not load devices." }, { status: 500 });

  const now = Date.now();
  const devices = (data ?? []).map((device) => {
    let status: "Online" | "Offline" | "Syncing" | "Needs Attention" = "Offline";
    if (device.sync_in_progress) status = "Syncing";
    else if (device.notification_permission_missing || device.session_expired) status = "Needs Attention";
    else if (device.last_heartbeat_at && now - new Date(device.last_heartbeat_at).getTime() <= 2 * 60 * 1000) status = "Online";
    else if (!device.last_sync_at || now - new Date(device.last_sync_at).getTime() > 24 * 60 * 60 * 1000) status = "Needs Attention";

    return { ...device, status, authorized_app_count: 0 };
  });

  return NextResponse.json({ devices });
}

export async function POST(request: NextRequest) {
  const auth = await getAuthenticatedParent(request);
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => ({}));
  const parsed = PairingCreateSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid request." }, { status: 400 });

  const service = createServiceSupabaseClient();
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const { data: rateLimit, error: rateError } = await service.rpc("fnm_check_pairing_rate_limit", {
    p_parent_id: auth.userId,
    p_ip: ip
  });
  if (rateError) return NextResponse.json({ error: "Could not validate pairing limit." }, { status: 500 });
  if (rateLimit !== true) return NextResponse.json({ error: "Too many pairing requests. Try again later." }, { status: 429 });

  const { data: limitRow } = await service
    .from("plan_limits")
    .select("max_active_devices")
    .eq("id", auth.userId)
    .maybeSingle();
  const maxDevices = limitRow?.max_active_devices ?? 10;

  const { count } = await service
    .from("child_devices")
    .select("id", { count: "exact", head: true })
    .eq("parent_id", auth.userId)
    .eq("active", true);
  if ((count ?? 0) >= maxDevices) {
    return NextResponse.json({ error: "This account has reached its active device limit." }, { status: 409 });
  }

  const rawToken = randomBytes(32).toString("base64url");
  const tokenHash = createHash("sha256").update(rawToken).digest("hex");
  const expiresAt = new Date(Date.now() + PAIRING_CONFIG.expiresMinutes * 60 * 1000).toISOString();

  const { error } = await service.from("device_pairings").insert({
    parent_id: auth.userId,
    token_hash: tokenHash,
    expires_at: expiresAt
  });
  if (error) return NextResponse.json({ error: "Could not create pairing." }, { status: 500 });

  const apiBaseUrl = process.env.NEXT_PUBLIC_APP_URL;
  if (!apiBaseUrl) return NextResponse.json({ error: "Server URL is not configured." }, { status: 500 });
  const payload = JSON.stringify({ token: rawToken, apiBaseUrl });
  const qrCodeDataUrl = await QRCode.toDataURL(payload, { width: 320, margin: 2 });

  return NextResponse.json({ qrCodeDataUrl, expiresAt }, { status: 201 });
}
