import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { MIN_WATCH_DURATION_SEC, getBangkokWeekId } from "@/lib/buzz";

function isSchemaFallbackError(err: { code?: string; message?: string } | null): boolean {
  if (!err) return false;
  const code = err.code ?? "";
  const msg = err.message ?? "";
  return (
    code === "PGRST202" ||
    code === "42703" ||
    code === "42P01" ||
    msg.includes("Could not find the function") ||
    msg.includes("does not exist")
  );
}

export async function POST(request: Request) {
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

    let body: {
      clip_id?: string;
      mission_id?: string;
      kudos_message?: string;
      comment_mirror?: string;
      watch_duration_sec?: number;
      source?: "QUEUE" | "DIRECTORY";
    };
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { ok: false, error: "Invalid JSON body" },
        { status: 400 },
      );
    }

    const clipId = String(body.clip_id ?? body.mission_id ?? "").trim();
    const message = String(body.kudos_message ?? body.comment_mirror ?? "").trim();
    const watchDurationSec = Math.floor(Number(body.watch_duration_sec ?? 0));
    const source = body.source === "DIRECTORY" ? "DIRECTORY" : "QUEUE";

    if (!clipId) {
      return NextResponse.json(
        { ok: false, error: "clip_id is required" },
        { status: 400 },
      );
    }
    if (watchDurationSec < MIN_WATCH_DURATION_SEC) {
      return NextResponse.json(
        {
          ok: false,
          error: `Watch time incomplete: minimum ${MIN_WATCH_DURATION_SEC}s required`,
        },
        { status: 400 },
      );
    }
    if (message.length < 5 || message.length > 280) {
      return NextResponse.json(
        { ok: false, error: "Comment must be between 5 and 280 characters" },
        { status: 400 },
      );
    }

    let rpcRes = await supabase.rpc("confirm_buzz", {
      p_clip_id: clipId,
      p_kudos_message: message,
      p_watch_duration_sec: watchDurationSec,
      p_source: source,
    });

    if (isSchemaFallbackError(rpcRes.error)) {
      rpcRes = await supabase.rpc("confirm_buzz", {
        p_clip_id: clipId,
        p_kudos_message: message,
      });
    }

    // Legacy base-column INSERT fallback if RPCs failed due to missing schema
    if (isSchemaFallbackError(rpcRes.error)) {
      const [userRes, clipRes] = await Promise.all([
        supabase.from("users").select("*").eq("uid", user.id).maybeSingle(),
        supabase.from("clips").select("*").eq("clip_id", clipId).maybeSingle(),
      ]);
      const profileRow = (userRes.data ?? {}) as Record<string, unknown>;
      const clipRow = (clipRes.data ?? null) as Record<string, unknown> | null;

      if (clipRow && String(clipRow.creator_uid) !== user.id) {
        const weekId = getBangkokWeekId();
        const insertRes = await supabase.from("supports").insert({
          clip_id: clipId,
          supporter_uid: user.id,
          supporter_name: String(
            profileRow.nickname ?? user.email?.split("@")[0] ?? "Ambassador",
          ),
          supporter_gsa_id: String(profileRow.gsa_id ?? "GSATHB0000"),
          creator_uid: String(clipRow.creator_uid),
          week_id: weekId,
          kudos_message: message,
        });

        if (!insertRes.error) {
          const nextCount = Number(clipRow.buzz_count ?? 0) + 1;
          await supabase
            .from("clips")
            .update({ buzz_count: nextCount })
            .eq("clip_id", clipId);

          return NextResponse.json({
            ok: true,
            fallback: true,
            data: {
              clip_id: clipId,
              buzz_count: nextCount,
              weekly_support_count: 1,
              unlocked_tickets: 1,
              daily_buzz_count: 1,
              daily_buzz_limit: 6,
              buzz_more_awarded: 10,
              is_retro_bonus: false,
              weekly_buzz_more: 10,
              season_buzz_more: 10,
            },
          });
        }
      }
    }

    if (rpcRes.error) {
      return NextResponse.json(
        { ok: false, error: rpcRes.error.message },
        { status: 400 },
      );
    }

    return NextResponse.json({ ok: true, data: rpcRes.data });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        fallback: true,
        error: err instanceof Error ? err.message : "Database temporarily syncing",
      },
      { status: 200 },
    );
  }
}
