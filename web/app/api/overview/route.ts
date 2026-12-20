import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedParent } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const auth = await getAuthenticatedParent(request);
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const [devicesResult, eventsResult, groupsResult] = await Promise.all([
    auth.supabase
      .from("child_devices")
      .select("id,last_heartbeat_at,last_sync_at,sync_in_progress,notification_permission_missing,session_expired")
      .eq("parent_id", auth.userId)
      .eq("active", true),
    auth.supabase
      .from("notification_events")
      .select("id,device_id,package_name,delivered_at,created_at")
      .eq("parent_id", auth.userId)
      .order("created_at", { ascending: false })
      .limit(10),
    auth.supabase
      .from("device_groups")
      .select("id,device_group_members(device_id)")
      .eq("parent_id", auth.userId)
  ]);
  if (devicesResult.error || eventsResult.error || groupsResult.error) {
    return NextResponse.json({ error: "Could not load overview." }, { status: 500 });
  }

  const devices = devicesResult.data ?? [];
  const now = Date.now();
  let online = 0;
  let syncing = 0;
  let attention = 0;
  for (const device of devices) {
    if (device.sync_in_progress) syncing++;
    else if (
      device.notification_permission_missing ||
      device.session_expired ||
      !device.last_sync_at ||
      now - new Date(device.last_sync_at).getTime() > 24 * 60 * 60 * 1000
    ) attention++;
    else if (
      device.last_heartbeat_at &&
      now - new Date(device.last_heartbeat_at).getTime() <= 2 * 60 * 1000
    ) online++;
  }

  return NextResponse.json({
    totalDevices: devices.length,
    onlineDevices: online,
    syncingDevices: syncing,
    attentionDevices: attention,
    offlineDevices: Math.max(0, devices.length - online - syncing - attention),
    recentlySynced: devices.filter((device) =>
      device.last_sync_at &&
      now - new Date(device.last_sync_at).getTime() <= 24 * 60 * 60 * 1000
    ).length,
    groupCount: (groupsResult.data ?? []).length,
    recentActivity: eventsResult.data ?? []
  });
}
