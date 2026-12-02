import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  DAILY_BUZZ_CAP,
  MIN_WATCH_DURATION_SEC,
  getBangkokDateString,
  getBangkokWeekId,
} from "@/lib/buzz";
import { syncOwnSupportStatsToPublicMeta } from "@/lib/sync-self-stats";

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

function isLegacyDailyCapError(err: { message?: string } | null): boolean {
  if (!err?.message) return false;
  const lower = err.message.toLowerCase();
  return (
    lower.includes("daily buzz cap") ||
    lower.includes("6/day") ||
    lower.includes("daily cap") ||
    lower.includes("come back tomorrow")
  );
}

function isLegacyGsaOnlyRpcError(err: { message?: string } | null): boolean {
  if (!err?.message) return false;
  const lower = err.message.toLowerCase();
  return (
    lower.includes("complete your gsa onboarding") ||
    lower.includes("gsa onboarding profile")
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

    // Unlimited daily grind + Campus Supporter (Non-GSA) zero-migration fallback via direct supports INSERT
    if (
      isSchemaFallbackError(rpcRes.error) ||
      isLegacyDailyCapError(rpcRes.error) ||
      isLegacyGsaOnlyRpcError(rpcRes.error)
    ) {
      const writer = createAdminClient() ?? supabase;
      const [userRes, clipRes, dupRes] = await Promise.all([
        writer.from("users").select("*").eq("uid", user.id).maybeSingle(),
        writer.from("clips").select("*").eq("clip_id", clipId).maybeSingle(),
        writer
          .from("supports")
          .select("support_id")
          .eq("supporter_uid", user.id)
          .eq("clip_id", clipId)
          .maybeSingle(),
      ]);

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
          {
            ok: false,
            error: "กรุณาเลือกมหาวิทยาลัยและตั้งชื่อเล่นก่อนกดช่วยคลิป",
          },
          { status: 400 },
        );
      }

      const buzzPointsAwarded = isVerifiedGsa ? 10 : 5;
      const supporterGsaLabel = isVerifiedGsa ? rawGsa : "SUPPORTER";

      if (clipRow && String(clipRow.creator_uid) !== user.id) {
        const weekId = getBangkokWeekId();
        let insertRes = await writer.from("supports").insert({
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
          watch_duration_sec: watchDurationSec,
          buzz_more_base: buzzPointsAwarded,
          buzz_more_bonus: 0,
          source,
        });

        if (insertRes.error) {
          insertRes = await writer.from("supports").insert({
            clip_id: clipId,
            supporter_uid: user.id,
            supporter_name: String(
              profileRow.nickname ?? user.email?.split("@")[0] ?? "Supporter",
            ),
            supporter_gsa_id: supporterGsaLabel,
            creator_uid: String(clipRow.creator_uid),
            week_id: weekId,
            kudos_message: message,
          });
        }

        if (!insertRes.error) {
          const nextCount = Number(clipRow.buzz_count ?? 0) + 1;
          await writer
            .from("clips")
            .update({ buzz_count: nextCount })
            .eq("clip_id", clipId);

          const todayStr = getBangkokDateString();
          const { data: mySupportRows } = await writer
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

          try {
            await writer
              .from("users")
              .update({
                daily_buzz_count: nextDaily,
                last_buzz_date: todayStr,
                weekly_buzz_earned: nextWeekly,
                weekly_buzz_more: nextWeeklyPts,
                season_buzz_more: nextSeasonPts,
                total_supports_all_time: nextAllTime,
                updated_at: new Date().toISOString(),
              })
              .eq("uid", user.id);
          } catch {
            // Non-critical if legacy columns differ
          }

          await syncOwnSupportStatsToPublicMeta(supabase, user.id);

          return NextResponse.json({
            ok: true,
            fallback: true,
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

    await syncOwnSupportStatsToPublicMeta(supabase, user.id);

    const rpcPayload = (rpcRes.data ?? {}) as Record<string, unknown>;
    return NextResponse.json({
      ok: true,
      data: {
        ...rpcPayload,
        daily_buzz_limit: DAILY_BUZZ_CAP,
      },
    });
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
