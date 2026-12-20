import { createHash, randomBytes } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { createServiceSupabaseClient } from "@/lib/supabase/server";
import { PairingConsumeSchema } from "@/lib/validation";

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => ({}));
  const result = PairingConsumeSchema.safeParse(body);
  if (!result.success) {
    return NextResponse.json({ error: "Invalid pairing request." }, { status: 400 });
  }

  const service = createServiceSupabaseClient();
  const tokenHash = createHash("sha256").update(result.data.pairingToken).digest("hex");
  const usedAt = new Date().toISOString();
  const { data: pairings, error: pairingError } = await service.rpc("fnm_consume_pairing", {
    p_token_hash: tokenHash,
    p_used_at: usedAt
  });
  if (pairingError) {
    return NextResponse.json({ error: "Pairing could not be consumed." }, { status: 500 });
  }
  const pairing = pairings?.[0];
  if (!pairing) {
    return NextResponse.json({ error: "Pairing token expired or already used." }, { status: 410 });
  }

  const displayId = result.data.displayId ?? await generateDisplayId(service);
  const { data: device, error: deviceError } = await service
    .from("child_devices")
    .insert({ parent_id: pairing.parent_id, name: "Child device", display_id: displayId, active: true })
    .select("id")
    .single();
  if (deviceError) return NextResponse.json({ error: "Could not create device." }, { status: 500 });

  const sessionToken = randomBytes(32).toString("base64url");
  const sessionTokenHash = createHash("sha256").update(sessionToken).digest("hex");
  const { error: sessionError } = await service.from("device_sessions").insert({
    device_id: device.id,
    parent_id: pairing.parent_id,
    session_token_hash: sessionTokenHash
  });
  if (sessionError) return NextResponse.json({ error: "Could not create session." }, { status: 500 });

  await service.from("audit_logs").insert({
    parent_id: pairing.parent_id,
    device_id: device.id,
    action: "device_paired",
    metadata: { displayId }
  });

  return NextResponse.json({ sessionToken, deviceId: device.id, displayId }, { status: 201 });
}

async function generateDisplayId(service: ReturnType<typeof createServiceSupabaseClient>) {
  const { data, error } = await service.rpc("fnm_generate_display_id");
  if (error || !data) throw new Error("Could not generate display ID.");
  return data as string;
}
