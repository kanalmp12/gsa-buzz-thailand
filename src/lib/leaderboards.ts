import type { SupabaseClient } from "@supabase/supabase-js";
import { CURRENT_CAMPAIGN_WEEK, getBangkokWeekId } from "@/lib/buzz";
import { sanitizeSocialLinks } from "@/lib/social";
import { createAdminClient } from "@/lib/supabase/admin";
import type {
  HallOfFameEntry,
  LeaderboardEntry,
  SeasonGrandRankingEntry,
  ThreeTierLeaderboards,
  UniversityRankingEntry,
} from "@/types/buzz";

export async function getThreeTierLeaderboards(
  supabase: SupabaseClient,
): Promise<ThreeTierLeaderboards> {
  const weekId = getBangkokWeekId();

  let currentCampaignWeek = CURRENT_CAMPAIGN_WEEK;
  let rawBosses: Array<Record<string, unknown>> = [];
  let rawUnis: Array<Record<string, unknown>> = [];
  let rawHof: Array<Record<string, unknown>> = [];
  let rawSeason: Array<Record<string, unknown>> = [];

  try {
    const [campaignRes, bossRes, uniRes, hofRes, seasonRes] = await Promise.all([
      supabase.rpc("current_campaign_week"),
      supabase.rpc("get_weekly_boss_leaderboard"),
      supabase.rpc("get_university_rankings"),
      supabase.rpc("get_weekly_hall_of_fame"),
      supabase.rpc("get_season_grand_ranking"),
    ]);

    currentCampaignWeek =
      !campaignRes.error &&
      typeof campaignRes.data === "number" &&
      campaignRes.data >= 1
        ? campaignRes.data
        : CURRENT_CAMPAIGN_WEEK;

    rawBosses = (
      bossRes.error ? [] : (bossRes.data ?? [])
    ) as Array<Record<string, unknown>>;
    rawUnis = (
      uniRes.error ? [] : (uniRes.data ?? [])
    ) as Array<Record<string, unknown>>;
    rawHof = (
      hofRes.error ? [] : (hofRes.data ?? [])
    ) as Array<Record<string, unknown>>;
    rawSeason = (
      seasonRes.error ? [] : (seasonRes.data ?? [])
    ) as Array<Record<string, unknown>>;

    // Fallback: if boss or university RPCs fail (migrations not run yet),
    // compute safe rankings from base `users` table using `SELECT *`.
    if (bossRes.error || uniRes.error) {
      const usersRes = await supabase
        .from("users")
        .select("*")
        .not("gsa_id", "is", null)
        .limit(100);
      const baseUsers = (
        usersRes.error ? [] : (usersRes.data ?? [])
      ) as Array<Record<string, unknown>>;

      if (bossRes.error && baseUsers.length > 0) {
        rawBosses = [...baseUsers]
          .sort(
            (a, b) =>
              Number(b.total_supports_all_time ?? 0) -
              Number(a.total_supports_all_time ?? 0),
          )
          .slice(0, 20)
          .map((u, idx) => ({
            rank: idx + 1,
            uid: u.uid,
            gsa_id: u.gsa_id,
            nickname: u.nickname,
            university: u.university,
            social_handle: u.social_handle,
            social_links: u.social_links,
            avatar_url: u.avatar_url,
            weekly_honey_earned: Number(u.weekly_honey_earned ?? 0),
            weekly_buzz_more: Number(u.weekly_buzz_more ?? 0),
            weekly_support_count: Number(u.total_supports_all_time ?? 0),
            is_self: false,
          }));
      }

      if (uniRes.error && baseUsers.length > 0) {
        const byUni = new Map<
          string,
          { pts: number; honey: number; count: number }
        >();
        for (const u of baseUsers) {
          const uni = String(u.university ?? "").trim();
          if (!uni) continue;
          const prev = byUni.get(uni) ?? { pts: 0, honey: 0, count: 0 };
          prev.pts += Number(
            u.weekly_buzz_more ?? Number(u.total_supports_all_time ?? 0) * 10,
          );
          prev.honey += Number(u.weekly_honey_earned ?? 0);
          prev.count += 1;
          byUni.set(uni, prev);
        }
        rawUnis = Array.from(byUni.entries())
          .sort((a, b) => b[1].pts - a[1].pts)
          .map(([university, agg], idx) => ({
            rank: idx + 1,
            university,
            weekly_buzz_more: agg.pts,
            total_honey: agg.honey,
            contributor_count: agg.count,
            is_my_university: false,
          }));
      }
    }
  } catch {
    // Return safe empty leaderboard arrays instead of throwing 500
  }

  const topBosses: LeaderboardEntry[] = rawBosses.map((row) => {
    const legacyHandle =
      typeof row.social_handle === "string" ? row.social_handle : null;
    return {
      rank: Number(row.rank ?? 0),
      uid: String(row.uid ?? ""),
      gsa_id: String(row.gsa_id ?? ""),
      nickname: String(row.nickname ?? ""),
      university: String(row.university ?? ""),
      social_handle: legacyHandle,
      social_links: sanitizeSocialLinks(row.social_links, legacyHandle),
      avatar_url: typeof row.avatar_url === "string" ? row.avatar_url : null,
      weekly_honey_earned: Number(row.weekly_honey_earned ?? 0),
      weekly_buzz_more: Number(row.weekly_buzz_more ?? 0),
      weekly_support_count: Number(row.weekly_support_count ?? 0),
      is_self: Boolean(row.is_self),
    };
  });

  const topUniversities: UniversityRankingEntry[] = rawUnis.map((row) => ({
    rank: Number(row.rank ?? 0),
    university: String(row.university ?? ""),
    weekly_buzz_more: Number(
      row.weekly_buzz_more ?? row.total_honey ?? 0,
    ),
    total_honey: Number(row.total_honey ?? 0),
    contributor_count: Number(row.contributor_count ?? 0),
    is_my_university: Boolean(row.is_my_university),
  }));

  const weeklyHallOfFame: HallOfFameEntry[] = rawHof.map((row) => ({
    week_number: Number(row.week_number ?? 0),
    boss_user_id: typeof row.boss_user_id === "string" ? row.boss_user_id : null,
    boss_nickname: String(row.boss_nickname ?? "TBD"),
    boss_gsa_id: String(row.boss_gsa_id ?? ""),
    boss_university: String(row.boss_university ?? ""),
    boss_avatar_url:
      typeof row.boss_avatar_url === "string" ? row.boss_avatar_url : null,
    boss_honey_earned: Number(row.boss_honey_earned ?? 0),
    top_university: String(row.top_university ?? ""),
    top_university_buzz_more: Number(row.top_university_buzz_more ?? 0),
    finalized_at: String(row.finalized_at ?? new Date().toISOString()),
  }));

  const seasonGrandRanking: SeasonGrandRankingEntry[] = rawSeason.map((row) => ({
    rank: Number(row.rank ?? 0),
    university: String(row.university ?? ""),
    total_points: Number(row.total_points ?? 0),
    member_count: Number(row.member_count ?? 0),
    avg_points_per_member: Number(row.avg_points_per_member ?? 0),
    is_my_university: Boolean(row.is_my_university),
  }));

  return {
    currentCampaignWeek,
    weekId,
    liveWeeklyArena: {
      topBosses,
      topUniversities,
    },
    weeklyHallOfFame,
    seasonGrandRanking,
  };
}

/**
 * Admin/Cron helper: snapshots #1 Boss (weekly_honey_earned) and #1 University
 * (SUM(weekly_buzz_more)) into `weekly_hall_of_fame` before resetting weekly
 * counters on Sunday 23:59 UTC+7.
 */
export async function finalizeWeeklyChampions(
  weekNumber: number,
  resetWeekly = true,
): Promise<{ ok: boolean; data?: HallOfFameEntry; error?: string }> {
  const admin = createAdminClient();
  if (!admin) {
    return {
      ok: false,
      error: "SUPABASE_SERVICE_ROLE_KEY is not configured on the server.",
    };
  }

  const { data, error } = await admin.rpc("finalize_weekly_champions", {
    p_week_number: weekNumber,
    p_reset_weekly: resetWeekly,
  });

  if (error) {
    return { ok: false, error: error.message };
  }

  return { ok: true, data: data as HallOfFameEntry };
}

export interface UpsertHallOfFameInput {
  week_number: number;
  boss_gsa_id?: string | null;
  boss_nickname: string;
  boss_university?: string | null;
  boss_honey_earned: number;
  top_university: string;
  top_university_buzz_more: number;
}

/**
 * Admin helper to backfill past weekly winners (e.g., Weeks 1–6) into `weekly_hall_of_fame`.
 * Automatically resolves `boss_user_id` if a matching `gsa_id` already exists in `public.users`.
 */
export async function upsertHallOfFameChampion(
  input: UpsertHallOfFameInput,
): Promise<{ ok: boolean; data?: HallOfFameEntry; error?: string }> {
  const admin = createAdminClient();
  if (!admin) {
    return {
      ok: false,
      error: "SUPABASE_SERVICE_ROLE_KEY is not configured on the server.",
    };
  }

  const cleanGsa = (input.boss_gsa_id ?? "").trim().toUpperCase();
  let resolvedUserId: string | null = null;
  let resolvedNickname = input.boss_nickname.trim();
  let resolvedUni = (input.boss_university ?? "").trim();

  if (cleanGsa) {
    const { data: matchedUser } = await admin
      .from("users")
      .select("uid, nickname, university")
      .eq("gsa_id", cleanGsa)
      .maybeSingle();

    if (matchedUser) {
      resolvedUserId = matchedUser.uid;
      if (!resolvedNickname && matchedUser.nickname) {
        resolvedNickname = matchedUser.nickname;
      }
      if (!resolvedUni && matchedUser.university) {
        resolvedUni = matchedUser.university;
      }
    }
  }

  const { data, error } = await admin
    .from("weekly_hall_of_fame")
    .upsert(
      {
        week_number: input.week_number,
        boss_user_id: resolvedUserId,
        boss_nickname: resolvedNickname || "Champion",
        boss_gsa_id: cleanGsa || null,
        boss_university: resolvedUni || null,
        boss_honey_earned: Math.max(0, Math.floor(input.boss_honey_earned)),
        top_university: input.top_university.trim(),
        top_university_buzz_more: Math.max(
          0,
          Math.floor(input.top_university_buzz_more),
        ),
        finalized_at: new Date().toISOString(),
      },
      { onConflict: "week_number" },
    )
    .select("*")
    .single();

  if (error) {
    return { ok: false, error: error.message };
  }

  return {
    ok: true,
    data: {
      week_number: Number(data.week_number),
      boss_user_id: data.boss_user_id ?? null,
      boss_nickname: String(data.boss_nickname ?? resolvedNickname),
      boss_gsa_id: String(data.boss_gsa_id ?? cleanGsa),
      boss_university: String(data.boss_university ?? resolvedUni),
      boss_avatar_url: null,
      boss_honey_earned: Number(data.boss_honey_earned ?? 0),
      top_university: String(data.top_university ?? ""),
      top_university_buzz_more: Number(data.top_university_buzz_more ?? 0),
      finalized_at: String(data.finalized_at ?? new Date().toISOString()),
    },
  };
}
