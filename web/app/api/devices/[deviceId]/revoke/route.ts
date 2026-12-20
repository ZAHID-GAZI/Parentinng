import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedParent } from "@/lib/supabase/server";
import { DeviceIdSchema } from "@/lib/validation";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ deviceId: string }> }
) {
  const auth = await getAuthenticatedParent(request);
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { deviceId } = await context.params;
  if (!DeviceIdSchema.safeParse(deviceId).success) {
    return NextResponse.json({ error: "Invalid device." }, { status: 400 });
  }

  const { data: device, error: deviceError } = await auth.supabase
    .from("child_devices")
    .select("id")
    .eq("id", deviceId)
    .eq("parent_id", auth.userId)
    .eq("active", true)
    .maybeSingle();
  if (deviceError) return NextResponse.json({ error: "Could not revoke device." }, { status: 500 });
  if (!device) return NextResponse.json({ error: "Device not found." }, { status: 404 });

  const revokedAt = new Date().toISOString();
  const { error } = await auth.supabase
    .from("device_sessions")
    .update({ revoked_at: revokedAt })
    .eq("device_id", deviceId)
    .eq("parent_id", auth.userId)
    .is("revoked_at", null);
  if (error) return NextResponse.json({ error: "Could not revoke sessions." }, { status: 500 });

  await auth.supabase.from("audit_logs").insert({
    parent_id: auth.userId,
    device_id: deviceId,
    actor_id: auth.userId,
    action: "device_revoked",
    metadata: { revokedAt }
  });
  return NextResponse.json({ revoked: true });
}
