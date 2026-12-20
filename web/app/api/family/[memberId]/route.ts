import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedParent } from "@/lib/supabase/server";

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ memberId: string }> }
) {
  const auth = await getAuthenticatedParent(request);
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { memberId } = await context.params;
  if (!z.string().uuid().safeParse(memberId).success) {
    return NextResponse.json({ error: "Invalid member." }, { status: 400 });
  }
  const { data, error } = await auth.supabase
    .from("family_members")
    .delete()
    .eq("id", memberId)
    .eq("parent_id", auth.userId)
    .select("id")
    .maybeSingle();
  if (error) return NextResponse.json({ error: "Could not remove member." }, { status: 500 });
  if (!data) return NextResponse.json({ error: "Member not found." }, { status: 404 });
  return NextResponse.json({ removed: true });
}
