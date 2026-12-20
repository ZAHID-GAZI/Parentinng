import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedParent } from "@/lib/supabase/server";
import { DeviceIdSchema } from "@/lib/validation";

const SettingsSchema = z.object({
  retentionDays: z.number().int().min(1).max(365).optional(),
  contentStorageEnabled: z.boolean().optional()
});

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ deviceId: string }> }
) {
  const auth = await getAuthenticatedParent(request);
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { deviceId } = await context.params;
  if (!DeviceIdSchema.safeParse(deviceId).success) {
    return NextResponse.json({ error: "Invalid device." }, { status: 400 });
  }
  const { data, error } = await auth.supabase
    .from("child_devices")
    .select("retention_days,content_storage_enabled")
    .eq("id", deviceId)
    .eq("parent_id", auth.userId)
    .eq("active", true)
    .maybeSingle();
  if (error) return NextResponse.json({ error: "Could not load settings." }, { status: 500 });
  if (!data) return NextResponse.json({ error: "Device not found." }, { status: 404 });
  return NextResponse.json({
    retentionDays: data.retention_days,
    contentStorageEnabled: data.content_storage_enabled
  });
}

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
  const result = SettingsSchema.safeParse(await request.json().catch(() => ({})));
  if (!result.success) return NextResponse.json({ error: "Invalid settings." }, { status: 400 });

  const update: Record<string, unknown> = {};
  if (result.data.retentionDays !== undefined) update.retention_days = result.data.retentionDays;
  if (result.data.contentStorageEnabled !== undefined) {
    update.content_storage_enabled = result.data.contentStorageEnabled;
  }
  const { data, error } = await auth.supabase
    .from("child_devices")
    .update(update)
    .eq("id", deviceId)
    .eq("parent_id", auth.userId)
    .eq("active", true)
    .select("id")
    .maybeSingle();
  if (error) return NextResponse.json({ error: "Could not save settings." }, { status: 500 });
  if (!data) return NextResponse.json({ error: "Device not found." }, { status: 404 });

  await auth.supabase.from("audit_logs").insert({
    parent_id: auth.userId,
    device_id: deviceId,
    actor_id: auth.userId,
    action: "device_settings_changed",
    metadata: update
  });
  return NextResponse.json({ saved: true });
}
