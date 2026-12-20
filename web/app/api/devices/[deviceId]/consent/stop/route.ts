import { NextRequest, NextResponse } from "next/server";
import { getDeviceSession } from "@/lib/supabase/device-session";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ deviceId: string }> }
) {
  const auth = await getDeviceSession(request);
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { deviceId } = await context.params;
  if (deviceId !== auth.session.device_id) {
    return NextResponse.json({ error: "Device mismatch." }, { status: 403 });
  }
  await auth.service
    .from("child_devices")
    .update({ sync_in_progress: false })
    .eq("id", deviceId)
    .eq("parent_id", auth.session.parent_id);
  await auth.service.from("audit_logs").insert({
    parent_id: auth.session.parent_id,
    device_id: deviceId,
    action: "child_sync_stopped",
    metadata: { visibleConsentNotice: true }
  });
  await auth.service
    .from("consent_records")
    .update({ withdrawn_at: new Date().toISOString() })
    .eq("device_id", deviceId)
    .is("withdrawn_at", null);
  return NextResponse.json({ stopped: true });
}
