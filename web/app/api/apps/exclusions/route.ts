import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedParent } from "@/lib/supabase/server";
import { DEFAULT_EXCLUDED_PACKAGES } from "@/lib/notification-safety";

export async function GET(request: NextRequest) {
  const auth = await getAuthenticatedParent(request);
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  return NextResponse.json({
    neverCollected: [
      "Authentication codes and OTP",
      "SMS verification codes",
      "Banking information",
      "Passwords"
    ],
    defaultExcludedPackages: [...DEFAULT_EXCLUDED_PACKAGES]
  });
}
