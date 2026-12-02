import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { syncOwnSupportStatsToPublicMeta } from "@/lib/sync-self-stats";
import { DAILY_BUZZ_CAP } from "@/lib/buzz";

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ ok: false, error: "Authentication required" }, { status: 401 });

    const body = await request.json().catch(() => null) as {
      clip_id?: string;
      kudos_message?: string;
      watch_session_id?: string;
      source?: "QUEUE" | "DIRECTORY";
    } | null;
    if (!body) return NextResponse.json({ ok: false, error: "Invalid JSON body" }, { status: 400 });

    const clipId = String(body.clip_id ?? "").trim();
    const message = String(body.kudos_message ?? "").trim();
    const watchSessionId = String(body.watch_session_id ?? "").trim();
    const source = body.source === "DIRECTORY" ? "DIRECTORY" : "QUEUE";
    if (!clipId) return NextResponse.json({ ok: false, error: "clip_id is required" }, { status: 400 });
    if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(watchSessionId)) {
      return NextResponse.json({ ok: false, error: "A valid watch session is required" }, { status: 400 });
    }
    if (message.length < 5 || message.length > 280) {
      return NextResponse.json({ ok: false, error: "Comment must be between 5 and 280 characters" }, { status: 400 });
    }

    const { data, error } = await supabase.rpc("confirm_buzz_with_watch_session", {
      p_clip_id: clipId,
      p_kudos_message: message,
      p_watch_session_id: watchSessionId,
      p_source: source,
    });
    if (error) {
      return NextResponse.json({ ok: false, error: error.message }, { status: 400 });
    }

    await syncOwnSupportStatsToPublicMeta(supabase, user.id);
    return NextResponse.json({
      ok: true,
      data: { ...((data ?? {}) as Record<string, unknown>), daily_buzz_limit: DAILY_BUZZ_CAP },
    }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Database temporarily unavailable" },
      { status: 500 },
    );
  }
}
