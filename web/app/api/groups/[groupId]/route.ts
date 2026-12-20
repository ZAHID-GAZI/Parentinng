import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedParent } from "@/lib/supabase/server";

const UpdateSchema = z.object({ name: z.string().trim().min(1).max(60) });

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ groupId: string }> }
) {
  const auth = await getAuthenticatedParent(request);
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { groupId } = await context.params;
  if (!z.string().uuid().safeParse(groupId).success) {
    return NextResponse.json({ error: "Invalid group." }, { status: 400 });
  }
  const result = UpdateSchema.safeParse(await request.json().catch(() => ({})));
  if (!result.success) return NextResponse.json({ error: "Invalid group." }, { status: 400 });
  const { data, error } = await auth.supabase
    .from("device_groups")
    .update({ name: result.data.name })
    .eq("id", groupId)
    .eq("parent_id", auth.userId)
    .select("id,name")
    .maybeSingle();
  if (error) return NextResponse.json({ error: "Could not rename group." }, { status: 500 });
  if (!data) return NextResponse.json({ error: "Group not found." }, { status: 404 });
  return NextResponse.json({ group: data });
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ groupId: string }> }
) {
  const auth = await getAuthenticatedParent(request);
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { groupId } = await context.params;
  if (!z.string().uuid().safeParse(groupId).success) {
    return NextResponse.json({ error: "Invalid group." }, { status: 400 });
  }
  const { data, error } = await auth.supabase
    .from("device_groups")
    .delete()
    .eq("id", groupId)
    .eq("parent_id", auth.userId)
    .select("id")
    .maybeSingle();
  if (error) return NextResponse.json({ error: "Could not delete group." }, { status: 500 });
  if (!data) return NextResponse.json({ error: "Group not found." }, { status: 404 });
  return NextResponse.json({ deleted: true });
}
