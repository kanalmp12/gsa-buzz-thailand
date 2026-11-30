import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { CURRENT_CAMPAIGN_WEEK } from "@/lib/buzz";

export async function GET(request: Request) {
  try {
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

    if (!waterfallRes.error && Array.isArray(waterfallRes.data)) {
      return NextResponse.json({ ok: true, data: waterfallRes.data });
    }

    const legacyRes = await supabase.rpc("get_buzz_queue", {
      p_exclude_ids: excludeIds,
      p_soft_cap: 5,
      p_limit: limit,
    });

    if (!legacyRes.error && Array.isArray(legacyRes.data)) {
      return NextResponse.json({ ok: true, data: legacyRes.data });
    }

    // Final fallback: basic SELECT * from clips so queue never 500s
    let query = supabase
      .from("clips")
      .select("*")
      .neq("creator_uid", user.id)
      .order("buzz_count", { ascending: true })
      .order("created_at", { ascending: false })
      .limit(limit + excludeIds.length);

    if (excludeIds.length > 0) {
      query = query.not("clip_id", "in", `(${excludeIds.join(",")})`);
    }

    const directRes = await query;
    const rows = (
      (directRes.error ? [] : directRes.data) ?? []
    ) as Array<Record<string, unknown>>;

    const normalized = rows.slice(0, limit).map((row) => ({
      ...row,
      mission_week: Number(row.mission_week ?? CURRENT_CAMPAIGN_WEEK),
      buzz_count: Number(row.buzz_count ?? 0),
    }));

    return NextResponse.json({ ok: true, fallback: true, data: normalized });
  } catch {
    return NextResponse.json({ ok: true, fallback: true, data: [] });
  }
}
