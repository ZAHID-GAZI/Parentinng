import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedParent } from "@/lib/supabase/server";
import { getDeviceSession } from "@/lib/supabase/device-session";
import { sanitizeNotification } from "@/lib/notification-safety";

const IngestSchema = z.object({
  packageName: z.string().trim().min(1).max(160),
  title: z.string().trim().max(500).optional(),
  content: z.string().trim().max(2000).optional(),
  category: z.string().trim().max(80).optional(),
  deliveredAt: z.string().datetime().optional()
});

export async function POST(request: NextRequest) {
  const auth = await getDeviceSession(request);
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const parsed = IngestSchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: "Invalid notification." }, { status: 400 });

  const { data: device, error: deviceError } = await auth.service
    .from("child_devices")
    .select("id,content_storage_enabled")
    .eq("id", auth.session.device_id)
    .eq("parent_id", auth.session.parent_id)
    .eq("active", true)
    .maybeSingle();
  if (deviceError || !device) return NextResponse.json({ error: "Device not found." }, { status: 401 });

  const safe = sanitizeNotification({
    packageName: parsed.data.packageName,
    title: parsed.data.title,
    content: parsed.data.content,
    category: parsed.data.category,
    storeContent: device.content_storage_enabled
  });
  if (safe.drop) return NextResponse.json({ accepted: false, reason: "excluded-sensitive-content" });

  const { error } = await auth.service.from("notification_events").insert({
    parent_id: auth.session.parent_id,
    device_id: device.id,
    package_name: safe.packageName,
    title: safe.title,
    content: safe.content,
    category: safe.category,
    delivered_at: parsed.data.deliveredAt ?? new Date().toISOString()
  });
  if (error) return NextResponse.json({ error: "Could not store notification." }, { status: 500 });
  return NextResponse.json({ accepted: true });
}

const QuerySchema = z.object({
  deviceId: z.string().uuid().optional(),
  app: z.string().trim().min(1).max(160).optional(),
  search: z.string().trim().max(160).optional(),
  sort: z.enum(["newest", "oldest"]).default("newest"),
  cursor: z.string().max(512).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(25)
});

export async function GET(request: NextRequest) {
  const auth = await getAuthenticatedParent(request);
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const query = Object.fromEntries(request.nextUrl.searchParams);
  const parsed = QuerySchema.safeParse(query);
  if (!parsed.success) return NextResponse.json({ error: "Invalid query." }, { status: 400 });
  const { deviceId, app, search, sort, cursor, limit } = parsed.data;

  let queryBuilder = auth.supabase
    .from("notification_events")
    .select("id,parent_id,device_id,package_name,category,title,content,delivered_at,created_at")
    .eq("parent_id", auth.userId)
    .limit(limit + 1);

  if (deviceId) queryBuilder = queryBuilder.eq("device_id", deviceId);
  if (app) queryBuilder = queryBuilder.eq("package_name", app);
  if (search) {
    queryBuilder = queryBuilder.or(
      `package_name.ilike.%${search.replaceAll(",", " ")}% ,category.ilike.%${search}%`
    );
  }

  if (cursor) {
    try {
      const decoded = JSON.parse(Buffer.from(cursor, "base64url").toString("utf8")) as {
        createdAt: string;
        id: string;
      };
      if (sort === "newest") queryBuilder = queryBuilder.lt("created_at", decoded.createdAt);
      else queryBuilder = queryBuilder.gt("created_at", decoded.createdAt);
    } catch {
      return NextResponse.json({ error: "Invalid cursor." }, { status: 400 });
    }
  }

  queryBuilder = queryBuilder.order("created_at", { ascending: sort === "oldest" }).order("id", { ascending: true });
  const { data, error } = await queryBuilder;
  if (error) return NextResponse.json({ error: "Could not load notification activity." }, { status: 500 });

  const rows = data ?? [];
  const hasMore = rows.length > limit;
  const page = hasMore ? rows.slice(0, limit) : rows;
  const last = page.at(-1);
  const nextCursor = hasMore && last
    ? Buffer.from(JSON.stringify({ createdAt: last.created_at, id: last.id })).toString("base64url")
    : null;

  return NextResponse.json({ items: page, nextCursor });
}

export async function DELETE(request: NextRequest) {
  const auth = await getAuthenticatedParent(request);
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await request.json().catch(() => ({}));
  const parsed = z.object({ deviceId: z.string().uuid().optional() }).safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid delete request." }, { status: 400 });

  let queryBuilder = auth.supabase
    .from("notification_events")
    .delete({ count: "exact" })
    .eq("parent_id", auth.userId);
  if (parsed.data.deviceId) {
    queryBuilder = queryBuilder.eq("device_id", parsed.data.deviceId);
  }
  const { count, error } = await queryBuilder;
  if (error) return NextResponse.json({ error: "Could not delete notification history." }, { status: 500 });

  await auth.supabase.from("audit_logs").insert({
    parent_id: auth.userId,
    actor_id: auth.userId,
    action: "notification_history_deleted",
    metadata: { deviceId: parsed.data.deviceId ?? null, deletedCount: count ?? 0 }
  });
  return NextResponse.json({ deletedCount: count ?? 0 });
}
