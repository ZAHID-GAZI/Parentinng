import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedParent } from "@/lib/supabase/server";

const MemberSchema = z.object({
  name: z.string().trim().min(1).max(60),
  role: z.enum(["owner", "guardian", "viewer"]).default("viewer")
});

export async function GET(request: NextRequest) {
  const auth = await getAuthenticatedParent(request);
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { data, error } = await auth.supabase
    .from("family_members")
    .select("id,name,role,auth_user_id,created_at")
    .eq("parent_id", auth.userId)
    .order("created_at");
  if (error) return NextResponse.json({ error: "Could not load family members." }, { status: 500 });
  return NextResponse.json({ members: data ?? [] });
}

export async function POST(request: NextRequest) {
  const auth = await getAuthenticatedParent(request);
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const result = MemberSchema.safeParse(await request.json().catch(() => ({})));
  if (!result.success) return NextResponse.json({ error: "Invalid family member." }, { status: 400 });
  const { data, error } = await auth.supabase
    .from("family_members")
    .insert({ parent_id: auth.userId, name: result.data.name, role: result.data.role })
    .select("id,name,role,created_at")
    .single();
  if (error) return NextResponse.json({ error: "Could not add family member." }, { status: 500 });
  return NextResponse.json({ member: data }, { status: 201 });
}
