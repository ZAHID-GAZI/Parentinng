import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getDeviceSession } from "@/lib/supabase/device-session";

const HeartbeatSchema = z.object({
  notificationPermissionMissing: z.boolean().optional(),
  syncInProgress: z.boolean().optional()
});

export async function POST(request: NextRequest, context: { params: Promise<{ deviceId: string }> }) {
  const auth = await getDeviceSession(request);
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { deviceId } = await context.params;
  if (deviceId !== auth.session.device_id) {
    return NextResponse.json({ error: "Device mismatch." }, { status: 403 });
  }
  const result = HeartbeatSchema.safeParse(await request.json().catch(() => ({})));
  if (!result.success) return NextResponse.json({ error: "Invalid heartbeat." }, { status: 400 });

  const update: Record<string, unknown> = {
    last_heartbeat_at: new Date().toISOString(),
    session_expired: false
  };
  if (result.data.notificationPermissionMissing !== undefined) {
    update.notification_permission_missing = result.data.notificationPermissionMissing;
  }
  if (result.data.syncInProgress !== undefined) {
    update.sync_in_progress = result.data.syncInProgress;
  }
  const { error } = await auth.service
    .from("child_devices")
    .update(update)
    .eq("id", deviceId)
    .eq("parent_id", auth.session.parent_id)
    .eq("active", true);
  if (error) return NextResponse.json({ error: "Could not update heartbeat." }, { status: 500 });
  return NextResponse.json({ ok: true });
}
