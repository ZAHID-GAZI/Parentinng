import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedParent } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const auth = await getAuthenticatedParent(request);
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const cursor = request.nextUrl.searchParams.get("cursor");
  const limit = z.coerce.number().int().min(1).max(100).parse(
    request.nextUrl.searchParams.get("limit") ?? "25"
  );
  let query = auth.supabase
    .from("audit_logs")
    .select("id,action,metadata,device_id,actor_id,created_at")
    .eq("parent_id", auth.userId)
    .order("created_at", { ascending: false })
    .limit(limit + 1);
  if (cursor) {
    try {
      const decoded = JSON.parse(Buffer.from(cursor, "base64url").toString("utf8"));
      query = query.lt("created_at", z.string().parse(decoded.createdAt));
    } catch {
      return NextResponse.json({ error: "Invalid cursor." }, { status: 400 });
    }
  }
  const { data, error } = await query;
  if (error) return NextResponse.json({ error: "Could not load audit log." }, { status: 500 });
  const rows = data ?? [];
  const hasMore = rows.length > limit;
  const page = hasMore ? rows.slice(0, limit) : rows;
  const last = page.at(-1);
  const nextCursor = hasMore && last
    ? Buffer.from(JSON.stringify({ createdAt: last.created_at })).toString("base64url")
    : null;
  return NextResponse.json({ items: page, nextCursor });
}
