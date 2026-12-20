import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedParent } from "@/lib/supabase/server";

const MemberSchema = z.object({
  deviceId: z.string().uuid()
});

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ groupId: string }> }
) {
  const auth = await getAuthenticatedParent(request);
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { groupId } = await context.params;
  const result = MemberSchema.safeParse(await request.json().catch(() => ({})));
  if (!z.string().uuid().safeParse(groupId).success || !result.success) {
    return NextResponse.json({ error: "Invalid group member." }, { status: 400 });
  }
  const { data: device, error: deviceError } = await auth.supabase
    .from("child_devices")
    .select("id")
    .eq("id", result.data.deviceId)
    .eq("parent_id", auth.userId)
    .eq("active", true)
    .maybeSingle();
  if (deviceError) return NextResponse.json({ error: "Could not validate device." }, { status: 500 });
  if (!device) return NextResponse.json({ error: "Device not found." }, { status: 404 });

  const { error } = await auth.supabase.from("device_group_members").insert({
    parent_id: auth.userId,
    group_id: groupId,
    device_id: device.id
  });
  if (error) return NextResponse.json({ error: "Could not move device to group." }, { status: 500 });
  return NextResponse.json({ added: true }, { status: 201 });
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ groupId: string }> }
) {
  const auth = await getAuthenticatedParent(request);
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { groupId } = await context.params;
  const deviceId = request.nextUrl.searchParams.get("deviceId");
  if (!z.string().uuid().safeParse(groupId).success ||
      !deviceId || !z.string().uuid().safeParse(deviceId).success) {
    return NextResponse.json({ error: "Invalid group member." }, { status: 400 });
  }
  const { error } = await auth.supabase
    .from("device_group_members")
    .delete()
    .eq("parent_id", auth.userId)
    .eq("group_id", groupId)
    .eq("device_id", deviceId);
  if (error) return NextResponse.json({ error: "Could not remove device from group." }, { status: 500 });
  return NextResponse.json({ removed: true });
}
