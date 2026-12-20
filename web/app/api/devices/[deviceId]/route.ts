import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedParent } from "@/lib/supabase/server";
import { DeviceIdSchema, DeviceUpdateSchema } from "@/lib/validation";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ deviceId: string }> }
) {
  const auth = await getAuthenticatedParent(request);
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { deviceId } = await context.params;
  if (!DeviceIdSchema.safeParse(deviceId).success) {
    return NextResponse.json({ error: "Invalid device." }, { status: 400 });
  }

  const body = await request.json().catch(() => ({}));
  const result = DeviceUpdateSchema.safeParse(body);
  if (!result.success) {
    return NextResponse.json({ error: "Invalid device update." }, { status: 400 });
  }

  const { data, error } = await auth.supabase
    .from("child_devices")
    .update(result.data)
    .eq("id", deviceId)
    .eq("parent_id", auth.userId)
    .eq("active", true)
    .select("id")
    .maybeSingle();

  if (error) return NextResponse.json({ error: "Could not update device." }, { status: 500 });
  if (!data) return NextResponse.json({ error: "Device not found." }, { status: 404 });
  return NextResponse.json({ deviceId });
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ deviceId: string }> }
) {
  const auth = await getAuthenticatedParent(request);
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { deviceId } = await context.params;
  if (!DeviceIdSchema.safeParse(deviceId).success) {
    return NextResponse.json({ error: "Invalid device." }, { status: 400 });
  }

  const revokedAt = new Date().toISOString();
  const { error: sessionError } = await auth.supabase
    .from("device_sessions")
    .update({ revoked_at: revokedAt })
    .eq("device_id", deviceId)
    .eq("parent_id", auth.userId)
    .is("revoked_at", null);
  if (sessionError) return NextResponse.json({ error: "Could not revoke sessions." }, { status: 500 });

  const { data, error } = await auth.supabase
    .from("child_devices")
    .update({ active: false })
    .eq("id", deviceId)
    .eq("parent_id", auth.userId)
    .eq("active", true)
    .select("id")
    .maybeSingle();
  if (error) return NextResponse.json({ error: "Could not remove device." }, { status: 500 });
  if (!data) return NextResponse.json({ error: "Device not found." }, { status: 404 });

  await auth.supabase.from("audit_logs").insert({
    parent_id: auth.userId,
    device_id: deviceId,
    actor_id: auth.userId,
    action: "device_removed",
    metadata: { revokedAt }
  });
  return NextResponse.json({ removed: true });
}
