import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { syncOwnSupportStatsToPublicMeta } from "@/lib/sync-self-stats";
import {
  DAILY_BUZZ_CAP,
  MIN_WATCH_DURATION_SEC,
  getBangkokDateString,
  getBangkokWeekId,
} from "@/lib/buzz";

function isLegacyGsaOnlyBuzzError(message: string | undefined): boolean {
  const msg = (message ?? "").toLowerCase();
  return (
    msg.includes("complete your gsa onboarding profile") ||
    msg.includes("onboarding profile first")
  );
}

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

    if (!error) {
      await syncOwnSupportStatsToPublicMeta(supabase, user.id);
      return NextResponse.json({
        ok: true,
        data: { ...((data ?? {}) as Record<string, unknown>), daily_buzz_limit: DAILY_BUZZ_CAP },
      }, { headers: { "Cache-Control": "private, no-store" } });
    }

    // Zero-migration fallback for Completed Campus Supporters (+5 pts) still strictly verifying
    // the server-owned 25s row in `public.buzz_watch_sessions` before writing `public.supports`.
    if (isLegacyGsaOnlyBuzzError(error.message)) {
      const admin = createAdminClient();
      if (admin) {
        const [sessionRes, userRes, clipRes, dupRes] = await Promise.all([
          admin
            .from("buzz_watch_sessions")
            .select("session_id, uid, clip_id, source, started_at, expires_at, consumed_at")
            .eq("session_id", watchSessionId)
            .eq("uid", user.id)
            .eq("clip_id", clipId)
            .maybeSingle(),
          admin.from("users").select("*").eq("uid", user.id).maybeSingle(),
          admin.from("clips").select("*").eq("clip_id", clipId).maybeSingle(),
          admin
            .from("supports")
            .select("support_id")
            .eq("supporter_uid", user.id)
            .eq("clip_id", clipId)
            .maybeSingle(),
        ]);

        const sessionRow = sessionRes.data as {
          session_id: string;
          source: string;
          started_at: string;
          expires_at: string;
          consumed_at: string | null;
        } | null;

        if (!sessionRow || sessionRow.consumed_at !== null) {
          return NextResponse.json(
            { ok: false, error: "Watch session is invalid or already used" },
            { status: 400 },
          );
        }
        const nowMs = Date.now();
        if (Date.parse(sessionRow.expires_at) <= nowMs) {
          return NextResponse.json(
            { ok: false, error: "Watch session expired; open the clip again" },
            { status: 400 },
          );
        }
        const elapsedSec = Math.max(
          0,
          Math.floor((nowMs - Date.parse(sessionRow.started_at)) / 1000),
        );
        if (elapsedSec < MIN_WATCH_DURATION_SEC) {
          return NextResponse.json(
            { ok: false, error: "Watch time incomplete: please wait at least 25 seconds" },
            { status: 400 },
          );
        }
        if (dupRes.data?.support_id) {
          return NextResponse.json(
            { ok: false, error: "You have already supported this clip." },
            { status: 400 },
          );
        }

        const profileRow = (userRes.data ?? {}) as Record<string, unknown>;
        const clipRow = (clipRes.data ?? null) as Record<string, unknown> | null;
        const rawGsa = String(profileRow.gsa_id ?? "").trim().toUpperCase();
        const isVerifiedGsa = /^GSATHB\d{4}$/.test(rawGsa);
        const hasUniAndNick =
          typeof profileRow.university === "string" &&
          profileRow.university.trim().length >= 2 &&
          typeof profileRow.nickname === "string" &&
          profileRow.nickname.trim().length >= 1;

        if (!isVerifiedGsa && !hasUniAndNick) {
          return NextResponse.json(
            { ok: false, error: "กรุณาเลือกมหาวิทยาลัยและตั้งชื่อเล่นก่อนกดช่วยคลิป" },
            { status: 400 },
          );
        }

        if (clipRow && String(clipRow.creator_uid) !== user.id) {
          const weekId = getBangkokWeekId();
          const todayStr = getBangkokDateString();
          const buzzPointsAwarded = isVerifiedGsa ? 10 : 5;
          const supporterGsaLabel = isVerifiedGsa ? rawGsa : "SUPPORTER";
          const capturedSource =
            sessionRow.source === "DIRECTORY" ? "DIRECTORY" : "QUEUE";

          // Atomically claim the watch session first so concurrent requests cannot double-spend it.
          const { data: consumedSession } = await admin
            .from("buzz_watch_sessions")
            .update({ consumed_at: new Date().toISOString() })
            .eq("session_id", watchSessionId)
            .is("consumed_at", null)
            .select("session_id")
            .maybeSingle();

          if (!consumedSession?.session_id) {
            return NextResponse.json(
              { ok: false, error: "Watch session is invalid or already used" },
              { status: 400 },
            );
          }

          const { error: insertErr } = await admin.from("supports").insert({
            clip_id: clipId,
            supporter_uid: user.id,
            supporter_name: String(
              profileRow.nickname ?? user.email?.split("@")[0] ?? "Supporter",
            ),
            supporter_gsa_id: supporterGsaLabel,
            supporter_university:
              typeof profileRow.university === "string"
                ? profileRow.university
                : null,
            creator_uid: String(clipRow.creator_uid),
            week_id: weekId,
            kudos_message: message,
            watch_duration_sec: elapsedSec,
            buzz_more_base: buzzPointsAwarded,
            buzz_more_bonus: 0,
            source: capturedSource,
          });

          if (!insertErr) {
            const nextCount = Number(clipRow.buzz_count ?? 0) + 1;
            await admin
              .from("clips")
              .update({ buzz_count: nextCount })
              .eq("clip_id", clipId);

            const { data: mySupportRows } = await admin
              .from("supports")
              .select("week_id, created_at, is_flagged_fake")
              .eq("supporter_uid", user.id);
            const validRows = ((mySupportRows ?? []) as Array<{
              week_id?: string | null;
              created_at?: string | null;
              is_flagged_fake?: boolean | null;
            }>).filter((r) => !r.is_flagged_fake);
            const realTodayCount = validRows.filter(
              (r) =>
                r.created_at &&
                getBangkokDateString(new Date(r.created_at)) === todayStr,
            ).length;
            const realWeekCount = validRows.filter(
              (r) => String(r.week_id ?? "") === weekId,
            ).length;

            const nextDaily = Math.max(
              realTodayCount,
              Number(profileRow.daily_buzz_count ?? 0) + 1,
            );
            const nextWeekly = Math.max(
              realWeekCount,
              Number(profileRow.weekly_buzz_earned ?? 0) + 1,
            );
            const nextAllTime = Math.max(
              validRows.length,
              Number(profileRow.total_supports_all_time ?? 0) + 1,
            );
            const nextWeeklyPts =
              Number(profileRow.weekly_buzz_more ?? 0) + buzzPointsAwarded;
            const nextSeasonPts =
              Number(profileRow.season_buzz_more ?? 0) + buzzPointsAwarded;

            await admin
              .from("users")
              .update({
                daily_buzz_count: nextDaily,
                last_buzz_date: todayStr,
                weekly_buzz_earned: nextWeekly,
                weekly_buzz_week_id: weekId,
                weekly_buzz_more: nextWeeklyPts,
                weekly_buzz_more_week_id: weekId,
                season_buzz_more: nextSeasonPts,
                total_supports_all_time: nextAllTime,
                updated_at: new Date().toISOString(),
              })
              .eq("uid", user.id);

            await syncOwnSupportStatsToPublicMeta(supabase, user.id);

            return NextResponse.json(
              {
                ok: true,
                data: {
                  clip_id: clipId,
                  buzz_count: nextCount,
                  weekly_support_count: nextWeekly,
                  unlocked_tickets: isVerifiedGsa
                    ? Math.min(3, 1 + Math.floor(nextWeekly / 3))
                    : 0,
                  daily_buzz_count: nextDaily,
                  daily_buzz_limit: DAILY_BUZZ_CAP,
                  buzz_more_awarded: buzzPointsAwarded,
                  is_retro_bonus: false,
                  weekly_buzz_more: nextWeeklyPts,
                  season_buzz_more: nextSeasonPts,
                },
              },
              { headers: { "Cache-Control": "private, no-store" } },
            );
          }
        }
      }
    }

    return NextResponse.json({ ok: false, error: error.message }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Database temporarily unavailable" },
      { status: 500 },
    );
  }
}
