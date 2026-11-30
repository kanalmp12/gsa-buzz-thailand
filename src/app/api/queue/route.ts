import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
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

  const url = new URL(request.url);
  const excludeParam = url.searchParams.get("exclude_ids") ?? "";
  const excludeIds = excludeParam
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean);
  const limitParam = Number(url.searchParams.get("limit") ?? "3");
  const limit = Number.isFinite(limitParam)
    ? Math.min(10, Math.max(1, Math.floor(limitParam)))
    : 3;

  const waterfallRes = await supabase.rpc("get_waterfall_queue", {
    p_exclude_ids: excludeIds,
    p_limit: limit,
  });

  if (waterfallRes.error) {
    const legacyRes = await supabase.rpc("get_buzz_queue", {
      p_exclude_ids: excludeIds,
      p_soft_cap: 5,
      p_limit: limit,
    });
    if (legacyRes.error) {
      return NextResponse.json(
        { ok: false, error: legacyRes.error.message },
        { status: 400 },
      );
    }
    return NextResponse.json({ ok: true, data: legacyRes.data ?? [] });
  }

  return NextResponse.json({ ok: true, data: waterfallRes.data ?? [] });
}
