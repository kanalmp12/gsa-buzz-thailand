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

  const [campaignRes, bossRes, uniRes, hofRes, seasonRes] = await Promise.all([
    supabase.rpc("current_campaign_week"),
    supabase.rpc("get_weekly_boss_leaderboard"),
    supabase.rpc("get_university_rankings"),
    supabase.rpc("get_weekly_hall_of_fame"),
    supabase.rpc("get_season_grand_ranking"),
  ]);

  const currentCampaignWeek =
    typeof campaignRes.data === "number" && campaignRes.data >= 1
      ? campaignRes.data
      : CURRENT_CAMPAIGN_WEEK;

  const rawBosses = (bossRes.data ?? []) as Array<Record<string, unknown>>;
  const rawUnis = (uniRes.data ?? []) as Array<Record<string, unknown>>;
  const rawHof = (hofRes.data ?? []) as Array<Record<string, unknown>>;
  const rawSeason = (seasonRes.data ?? []) as Array<Record<string, unknown>>;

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
