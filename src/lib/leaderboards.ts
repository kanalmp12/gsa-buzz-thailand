import type { SupabaseClient } from "@supabase/supabase-js";
import { computeUnifiedScoringSnapshot } from "@/lib/scoring";
import { createAdminClient } from "@/lib/supabase/admin";
import type {
  HallOfFameEntry,
  ThreeTierLeaderboards,
} from "@/types/buzz";

export async function getThreeTierLeaderboards(
  supabase: SupabaseClient,
): Promise<ThreeTierLeaderboards> {
  let currentUserId: string | null = null;
  try {
    const authRes = await supabase.auth.getUser();
    currentUserId = authRes.data.user?.id ?? null;
  } catch {
    currentUserId = null;
  }

  const [snapshot, hofRes] = await Promise.all([
    computeUnifiedScoringSnapshot(supabase, currentUserId),
    (async () => {
      try {
        return await supabase.rpc("get_weekly_hall_of_fame");
      } catch {
        return { data: [], error: true };
      }
    })(),
  ]);

  const rawHof = (
    hofRes.error ? [] : (hofRes.data ?? [])
  ) as Array<Record<string, unknown>>;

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

  return {
    currentCampaignWeek: snapshot.currentCampaignWeek,
    weekId: snapshot.weekId,
    liveWeeklyArena: {
      topBosses: snapshot.topBosses,
      topUniversities: snapshot.topUniversities,
    },
    weeklyHallOfFame,
    seasonGrandRanking: snapshot.seasonGrandRanking,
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
