import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedParent } from "@/lib/supabase/server";

const GroupSchema = z.object({
  name: z.string().trim().min(1).max(60)
});

export async function GET(request: NextRequest) {
  const auth = await getAuthenticatedParent(request);
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { data, error } = await auth.supabase
    .from("device_groups")
    .select("id,name,created_at,device_group_members(device_id)")
    .eq("parent_id", auth.userId)
    .order("name");
  if (error) return NextResponse.json({ error: "Could not load groups." }, { status: 500 });
  return NextResponse.json({ groups: data ?? [] });
}

export async function POST(request: NextRequest) {
  const auth = await getAuthenticatedParent(request);
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const result = GroupSchema.safeParse(await request.json().catch(() => ({})));
  if (!result.success) return NextResponse.json({ error: "Invalid group." }, { status: 400 });
  const { data, error } = await auth.supabase
    .from("device_groups")
    .insert({ parent_id: auth.userId, name: result.data.name })
    .select("id,name")
    .single();
  if (error) return NextResponse.json({ error: "Could not create group." }, { status: 500 });
  await auth.supabase.from("audit_logs").insert({
    parent_id: auth.userId,
    actor_id: auth.userId,
    action: "device_group_created",
    metadata: { groupId: data.id, name: data.name }
  });
  return NextResponse.json({ group: data }, { status: 201 });
}
