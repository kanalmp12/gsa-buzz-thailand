import type { SupabaseClient } from "@supabase/supabase-js";
import { computeUnifiedScoringSnapshot } from "@/lib/scoring";
import { createAdminClient } from "@/lib/supabase/admin";
import { findUniversityEntry } from "@/lib/universities";
import { normalizeGsaId } from "@/lib/buzz";
import type {
  HallOfFameEntry,
  LeaderboardOverrideItem,
  LeaderboardOverrideMode,
  LeaderboardOverrideScope,
  LeaderboardOverrideTargetType,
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
    lastUpdatedAt: snapshot.lastUpdatedAt,
    activeOverridesCount: snapshot.activeOverridesCount,
    liveWeeklyArena: {
      topBosses: snapshot.topBosses,
      topUniversities: snapshot.topUniversities,
      recentBossDeltas: snapshot.recentBossDeltas,
      recentUniDeltas: snapshot.recentUniDeltas,
    },
    weeklyHallOfFame,
    seasonGrandRanking: snapshot.seasonGrandRanking,
    recentSeasonDeltas: snapshot.recentSeasonDeltas,
    territoryMap: snapshot.territoryMap,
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

export async function deleteHallOfFameChampion(
  weekNumber: number,
): Promise<{ ok: boolean; error?: string }> {
  const admin = createAdminClient();
  if (!admin) {
    return {
      ok: false,
      error: "SUPABASE_SERVICE_ROLE_KEY is not configured on the server.",
    };
  }

  const { error } = await admin
    .from("weekly_hall_of_fame")
    .delete()
    .eq("week_number", weekNumber);

  if (error) {
    return { ok: false, error: error.message };
  }

  return { ok: true };
}

export interface UpsertLeaderboardOverrideInput {
  target_type: LeaderboardOverrideTargetType;
  target_key: string;
  display_label?: string;
  scope: LeaderboardOverrideScope;
  mode: LeaderboardOverrideMode;
  points_value: number;
  honey_value?: number | null;
  note?: string;
  updated_by?: string;
}

function normalizeOverrideTarget(
  targetType: LeaderboardOverrideTargetType,
  rawKey: string,
  rawLabel?: string,
): { key: string; label: string } {
  const trimmedKey = rawKey.trim();
  const trimmedLabel = (rawLabel ?? "").trim();

  if (targetType === "UNIVERSITY") {
    const matched = findUniversityEntry(trimmedKey || trimmedLabel);
    if (matched) {
      return {
        key: matched.abbrEn.toLowerCase(),
        label: trimmedLabel || `${matched.nameTh} (${matched.abbrEn})`,
      };
    }
    return {
      key: (trimmedKey || trimmedLabel).toLowerCase(),
      label: trimmedLabel || trimmedKey,
    };
  }

  // USER: preserve UUID if UUID-like, otherwise normalize GSA ID
  const uuidLike =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      trimmedKey,
    );
  const key = uuidLike ? trimmedKey : normalizeGsaId(trimmedKey);
  return {
    key,
    label: trimmedLabel || key,
  };
}

function mapOverrideRow(row: Record<string, unknown>): LeaderboardOverrideItem {
  return {
    id: String(row.id ?? ""),
    target_type: row.target_type === "USER" ? "USER" : "UNIVERSITY",
    target_key: String(row.target_key ?? ""),
    display_label: String(row.display_label ?? ""),
    scope:
      row.scope === "WEEKLY" || row.scope === "SEASON" ? row.scope : "BOTH",
    mode: row.mode === "DELTA" ? "DELTA" : "SET",
    points_value: Number(row.points_value ?? 0) || 0,
    honey_value:
      row.honey_value === null || row.honey_value === undefined
        ? null
        : Number(row.honey_value) || 0,
    note: String(row.note ?? ""),
    updated_by: String(row.updated_by ?? "OWNER"),
    updated_at: String(row.updated_at ?? new Date().toISOString()),
  };
}

export async function listLeaderboardOverrides(): Promise<{
  ok: boolean;
  data: LeaderboardOverrideItem[];
  migrationMissing?: boolean;
  error?: string;
}> {
  const admin = createAdminClient();
  if (!admin) {
    return {
      ok: false,
      data: [],
      error: "SUPABASE_SERVICE_ROLE_KEY is not configured on the server.",
    };
  }

  const { data, error } = await admin
    .from("leaderboard_overrides")
    .select("*")
    .order("updated_at", { ascending: false });

  if (error) {
    const missing =
      error.code === "42P01" ||
      error.message.toLowerCase().includes("leaderboard_overrides");
    return {
      ok: false,
      data: [],
      migrationMissing: missing,
      error: missing
        ? "ตาราง leaderboard_overrides ยังไม่ได้สร้างใน Supabase กรุณารัน migration 20261201000004_owner_leaderboard_overrides.sql"
        : error.message,
    };
  }

  return {
    ok: true,
    data: ((data ?? []) as Array<Record<string, unknown>>).map(mapOverrideRow),
  };
}

export async function upsertLeaderboardOverride(
  input: UpsertLeaderboardOverrideInput,
): Promise<{
  ok: boolean;
  data?: LeaderboardOverrideItem;
  error?: string;
}> {
  const admin = createAdminClient();
  if (!admin) {
    return {
      ok: false,
      error: "SUPABASE_SERVICE_ROLE_KEY is not configured on the server.",
    };
  }

  const normalized = normalizeOverrideTarget(
    input.target_type,
    input.target_key,
    input.display_label,
  );
  if (!normalized.key) {
    return { ok: false, error: "target_key is required." };
  }

  const pointsValue = Math.trunc(Number(input.points_value));
  if (!Number.isFinite(pointsValue)) {
    return { ok: false, error: "points_value must be a valid integer." };
  }
  if (input.mode === "SET" && pointsValue < 0) {
    return { ok: false, error: "SET points_value must be >= 0." };
  }

  const honeyValue =
    input.honey_value === null || input.honey_value === undefined
      ? null
      : Math.trunc(Number(input.honey_value));
  if (honeyValue !== null && !Number.isFinite(honeyValue)) {
    return { ok: false, error: "honey_value must be a valid integer." };
  }

  const { data, error } = await admin
    .from("leaderboard_overrides")
    .upsert(
      {
        target_type: input.target_type,
        target_key: normalized.key,
        display_label: normalized.label,
        scope: input.scope,
        mode: input.mode,
        points_value: pointsValue,
        honey_value: honeyValue,
        note: (input.note ?? "").trim().slice(0, 200),
        updated_by: (input.updated_by ?? "OWNER").trim() || "OWNER",
        updated_at: new Date().toISOString(),
      },
      { onConflict: "target_type,target_key,scope" },
    )
    .select("*")
    .single();

  if (error) {
    return { ok: false, error: error.message };
  }

  return {
    ok: true,
    data: mapOverrideRow(data as Record<string, unknown>),
  };
}

export async function bulkUpsertLeaderboardOverrides(
  items: UpsertLeaderboardOverrideInput[],
): Promise<{
  ok: boolean;
  data?: LeaderboardOverrideItem[];
  error?: string;
}> {
  const admin = createAdminClient();
  if (!admin) {
    return {
      ok: false,
      error: "SUPABASE_SERVICE_ROLE_KEY is not configured on the server.",
    };
  }

  if (!Array.isArray(items) || items.length === 0) {
    return { ok: false, error: "No override items provided." };
  }

  const nowIso = new Date().toISOString();
  const deduped = new Map<string, Record<string, unknown>>();

  for (const item of items.slice(0, 200)) {
    const normalized = normalizeOverrideTarget(
      item.target_type,
      item.target_key,
      item.display_label,
    );
    if (!normalized.key) continue;

    const pointsValue = Math.trunc(Number(item.points_value));
    if (!Number.isFinite(pointsValue)) continue;
    if (item.mode === "SET" && pointsValue < 0) continue;

    const honeyValue =
      item.honey_value === null || item.honey_value === undefined
        ? null
        : Math.trunc(Number(item.honey_value));

    const dedupKey = `${item.target_type}::${normalized.key}::${item.scope}`;
    deduped.set(dedupKey, {
      target_type: item.target_type,
      target_key: normalized.key,
      display_label: normalized.label,
      scope: item.scope,
      mode: item.mode,
      points_value: pointsValue,
      honey_value:
        honeyValue !== null && Number.isFinite(honeyValue) ? honeyValue : null,
      note: (item.note ?? "").trim().slice(0, 200),
      updated_by: (item.updated_by ?? "OWNER").trim() || "OWNER",
      updated_at: nowIso,
    });
  }

  const payload = Array.from(deduped.values());
  if (payload.length === 0) {
    return { ok: false, error: "No valid rows found to upsert." };
  }

  const { data, error } = await admin
    .from("leaderboard_overrides")
    .upsert(payload, { onConflict: "target_type,target_key,scope" })
    .select("*");

  if (error) {
    return { ok: false, error: error.message };
  }

  return {
    ok: true,
    data: ((data ?? []) as Array<Record<string, unknown>>).map(mapOverrideRow),
  };
}

export async function deleteLeaderboardOverride(
  id: string,
): Promise<{ ok: boolean; error?: string }> {
  const admin = createAdminClient();
  if (!admin) {
    return {
      ok: false,
      error: "SUPABASE_SERVICE_ROLE_KEY is not configured on the server.",
    };
  }

  const { error } = await admin
    .from("leaderboard_overrides")
    .delete()
    .eq("id", id);

  if (error) {
    return { ok: false, error: error.message };
  }

  return { ok: true };
}

export async function resetLeaderboardOverrides(options?: {
  target_type?: LeaderboardOverrideTargetType;
  scope?: LeaderboardOverrideScope;
}): Promise<{ ok: boolean; error?: string }> {
  const admin = createAdminClient();
  if (!admin) {
    return {
      ok: false,
      error: "SUPABASE_SERVICE_ROLE_KEY is not configured on the server.",
    };
  }

  let query = admin.from("leaderboard_overrides").delete();
  if (options?.target_type) {
    query = query.eq("target_type", options.target_type);
  }
  if (options?.scope) {
    query = query.eq("scope", options.scope);
  }
  // PostgREST requires at least one filter on DELETE
  query = query.not("id", "is", null);

  const { error } = await query;
  if (error) {
    return { ok: false, error: error.message };
  }

  return { ok: true };
}

export async function updateCampaignWeek(
  weekNumber: number,
): Promise<{ ok: boolean; currentCampaignWeek?: number; error?: string }> {
  const admin = createAdminClient();
  if (!admin) {
    return {
      ok: false,
      error: "SUPABASE_SERVICE_ROLE_KEY is not configured on the server.",
    };
  }

  if (!Number.isInteger(weekNumber) || weekNumber < 1 || weekNumber > 52) {
    return {
      ok: false,
      error: "week_number must be an integer between 1 and 52.",
    };
  }

  const { error } = await admin.from("campaign_config").upsert(
    {
      id: 1,
      current_campaign_week: weekNumber,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "id" },
  );

  if (error) {
    return { ok: false, error: error.message };
  }

  return { ok: true, currentCampaignWeek: weekNumber };
}
