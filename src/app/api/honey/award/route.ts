import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json(
      { ok: false, error: "Authentication required" },
      { status: 401 },
    );
  }

  let body: {
    support_id?: string;
    buzz_log_id?: string;
    tier?: "BEST_FEEDBACK" | "HELPFUL_TIP";
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid JSON body" },
      { status: 400 },
    );
  }

  const supportId = String(body.support_id ?? body.buzz_log_id ?? "").trim();
  const tier = body.tier;

  if (!supportId || (tier !== "BEST_FEEDBACK" && tier !== "HELPFUL_TIP")) {
    return NextResponse.json(
      {
        ok: false,
        error: "support_id and tier ('BEST_FEEDBACK' | 'HELPFUL_TIP') are required",
      },
      { status: 400 },
    );
  }

  const { data, error } = await supabase.rpc("award_honey", {
    p_support_id: supportId,
    p_tier: tier,
  });

  if (error) {
    return NextResponse.json(
      { ok: false, error: error.message },
      { status: 400 },
    );
  }

  return NextResponse.json({ ok: true, data });
}
