import { createHash } from "crypto";
import { NextRequest } from "next/server";
import { createServiceSupabaseClient } from "./server";

export async function getDeviceSession(request: NextRequest) {
  const authorization = request.headers.get("authorization");
  if (!authorization?.startsWith("Bearer ")) return null;
  const rawToken = authorization.slice("Bearer ".length);
  if (rawToken.length < 32) return null;

  const tokenHash = createHash("sha256").update(rawToken).digest("hex");
  const service = createServiceSupabaseClient();
  const { data: session, error } = await service
    .from("device_sessions")
    .select("id,device_id,parent_id,revoked_at,expires_at")
    .eq("session_token_hash", tokenHash)
    .is("revoked_at", null)
    .maybeSingle();
  if (error || !session) return null;
  if (session.expires_at && new Date(session.expires_at).getTime() <= Date.now()) return null;

  await service
    .from("device_sessions")
    .update({ last_used_at: new Date().toISOString() })
    .eq("id", session.id);
  return { session, service };
}
