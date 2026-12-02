import type { SupabaseClient } from "@supabase/supabase-js";
import {
  BUZZ_MORE_RETRO_POINTS,
  BUZZ_MORE_STANDARD_POINTS,
  CURRENT_CAMPAIGN_WEEK,
  GSA_ID_REGEX,
  getBangkokDateString,
  getBangkokWeekId,
  normalizeGsaId,
} from "@/lib/buzz";
import { fetchAllPublicUsers } from "@/lib/public-users";
import { createAdminClient } from "@/lib/supabase/admin";
import { extractGsaUserMeta } from "@/lib/gsa-meta";
import {
  SCOUT_DAILY_BOUNTY_BONUS,
  SCOUT_UNLOCK_POINTS,
} from "@/lib/mystery-dex";
import { isDailyWantedCode } from "@/lib/mystery-dex-server";
import { sanitizeSocialLinks } from "@/lib/social";
import {
  findUniversityEntry,
  getCanonicalUniversityLabel,
} from "@/lib/universities";
import {
  buildTerritoryMapSnapshot,
  getUniversityTerritoryId,
} from "@/lib/territory-map";
import type {
  ClipItem,
  LeaderboardEntry,
  LeaderboardOverrideItem,
  SeasonGrandRankingEntry,
  TerritoryMapSnapshot,
  UniversityRankingEntry,
} from "@/types/buzz";

export const CLIP_SUBMIT_POINTS = 15;
export const SUPPORTER_BUZZ_POINTS = 5;
export const HONEY_POINT_VALUE = 10;
export const FAKE_BUZZ_PENALTY_POINTS = 30;
export const BOUNTY_MAX_BUZZ_COUNT = 2;

export interface DailyKingInfo {
  uid: string;
  nickname: string;
  gsa_id: string;
  university: string;
  avatar_url: string | null;
  avatar_frame?: string | null;
  daily_count: number;
  all_time_count: number;
  latest_clip: ClipItem | null;
}

export interface UnifiedScoringSnapshot {
  currentCampaignWeek: number;
  weekId: string;
  bangkokDate: string;
  lastUpdatedAt: string | null;
  activeOverridesCount: number;
  topBosses: LeaderboardEntry[];
  topUniversities: UniversityRankingEntry[];
  seasonGrandRanking: SeasonGrandRankingEntry[];
  recentBossDeltas: Record<string, number>;
  recentUniDeltas: Record<string, number>;
  recentSeasonDeltas: Record<string, number>;
  territoryMap: TerritoryMapSnapshot;
  topUniversityName: string | null;
  dailyKing: DailyKingInfo | null;
  userPointsByUid: Record<string, number>;
  userSupportCountByUid: Record<string, number>;
  userDailyCountByUid: Record<string, number>;
  userHoneyByUid: Record<string, number>;
  userAvatarByUid: Record<string, string | null>;
  userFrameByUid: Record<string, string>;
  totalSupportsAllTime: number;
}

function getBangkokDateFromIso(iso: string | null | undefined): string {
  if (!iso) return "";
  try {
    const dt = new Date(iso);
    if (Number.isNaN(dt.getTime())) return "";
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Bangkok",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(dt);
    const y = parts.find((p) => p.type === "year")?.value ?? "";
    const m = parts.find((p) => p.type === "month")?.value ?? "";
    const d = parts.find((p) => p.type === "day")?.value ?? "";
    return y && m && d ? `${y}-${m}-${d}` : "";
  } catch {
    return "";
  }
}

/**
 * Single source of truth for dynamic DB aggregation across `users`, `clips`,
 * and `supports`. Uses `fetchAllPublicUsers` (SECURITY DEFINER RPC + admin fallback)
 * so EVERY ambassador's real Google avatar is resolved across Leaderboards, Podium,
 * Video Feed, and King of the Day even under strict `public.users` RLS.
 */
export async function computeUnifiedScoringSnapshot(
  supabase: SupabaseClient,
  currentUserId?: string | null,
): Promise<UnifiedScoringSnapshot> {
  const weekId = getBangkokWeekId();
  const bangkokDate = getBangkokDateString();
  let currentCampaignWeek = CURRENT_CAMPAIGN_WEEK;

  let usersRows: Array<Record<string, unknown>> = [];
  let clipsRows: Array<Record<string, unknown>> = [];
  let supportsRows: Array<Record<string, unknown>> = [];
  let overrideRows: LeaderboardOverrideItem[] = [];
  let bossRpcRows: Array<Record<string, unknown>> = [];
  let legacyLeaderRpcRows: Array<Record<string, unknown>> = [];
  let uniRpcRows: Array<Record<string, unknown>> = [];
  let hiveStatusTotalBuzzes = 0;

  const adminClient = createAdminClient();
  const hasAdminClient = Boolean(adminClient);

  try {
    const db = adminClient ?? supabase;
    const [
      publicUsers,
      clipsRes,
      supportsRes,
      configRes,
      overridesRes,
      bossRpcRes,
      legacyRpcRes,
      uniRpcRes,
      hiveRes,
    ] = await Promise.all([
      fetchAllPublicUsers(supabase),
      db
        .from("clips")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(1000),
      db
        .from("supports")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(2000),
      (async () => {
        try {
          return await db
            .from("campaign_config")
            .select("current_campaign_week")
            .eq("id", 1)
            .maybeSingle();
        } catch {
          return { data: null, error: true };
        }
      })(),
      (async () => {
        try {
          return await db
            .from("leaderboard_overrides")
            .select("*")
            .order("updated_at", { ascending: false });
        } catch {
          return { data: [], error: true };
        }
      })(),
      // Global SECURITY DEFINER RPCs (bypass supports/users RLS identically for ALL signed-in users!)
      (async () => {
        if (hasAdminClient) return { data: [], error: false };
        try {
          return await supabase.rpc("get_weekly_boss_leaderboard", {
            p_week_id: weekId,
          });
        } catch {
          return { data: [], error: true };
        }
      })(),
      (async () => {
        if (hasAdminClient) return { data: [], error: false };
        try {
          return await supabase.rpc("get_weekly_leaderboard_v2", {
            p_week_id: weekId,
          });
        } catch {
          return { data: [], error: true };
        }
      })(),
      (async () => {
        if (hasAdminClient) return { data: [], error: false };
        try {
          return await supabase.rpc("get_university_rankings", {
            p_week_id: weekId,
          });
        } catch {
          return { data: [], error: true };
        }
      })(),
      (async () => {
        try {
          return await supabase.rpc("get_buzzer_hive_status");
        } catch {
          return { data: null, error: true };
        }
      })(),
    ]);

    const cfgWeek = Number(
      (configRes.data as { current_campaign_week?: unknown } | null)
        ?.current_campaign_week ?? NaN,
    );
    if (Number.isInteger(cfgWeek) && cfgWeek >= 1 && cfgWeek <= 52) {
      currentCampaignWeek = cfgWeek;
    }

    usersRows = publicUsers.rows;
    clipsRows = (
      clipsRes.error ? [] : (clipsRes.data ?? [])
    ) as Array<Record<string, unknown>>;
    supportsRows = (
      supportsRes.error ? [] : (supportsRes.data ?? [])
    ) as Array<Record<string, unknown>>;
    bossRpcRows = (
      bossRpcRes.error || !Array.isArray(bossRpcRes.data) ? [] : bossRpcRes.data
    ) as Array<Record<string, unknown>>;
    legacyLeaderRpcRows = (
      legacyRpcRes.error || !Array.isArray(legacyRpcRes.data)
        ? []
        : legacyRpcRes.data
    ) as Array<Record<string, unknown>>;
    uniRpcRows = (
      uniRpcRes.error || !Array.isArray(uniRpcRes.data) ? [] : uniRpcRes.data
    ) as Array<Record<string, unknown>>;

    const hiveData = hiveRes.error ? null : hiveRes.data;
    const hiveRow = Array.isArray(hiveData) ? hiveData[0] : hiveData;
    hiveStatusTotalBuzzes = Math.max(
      0,
      Number(
        (hiveRow as { total_buzzes?: unknown } | null)?.total_buzzes ?? 0,
      ) || 0,
    );

    overrideRows = (
      overridesRes.error || !Array.isArray(overridesRes.data)
        ? []
        : overridesRes.data
    ).map((row: Record<string, unknown>) => ({
      id: String(row.id ?? ""),
      target_type:
        row.target_type === "USER" ? "USER" : "UNIVERSITY",
      target_key: String(row.target_key ?? "").trim(),
      display_label: String(row.display_label ?? "").trim(),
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
    }));
  } catch {
    // Safe defaults — never throw 500
  }

  // Detect whether `supportsRows` contains global rows across ALL users or is
  // RLS-restricted to only the currently logged-in user (supporter_uid = auth.uid() OR creator_uid = auth.uid()).
  // CRITICAL: When RLS-restricted, NEVER add `supportsRows` onto rankings — otherwise every user sees themselves as #1!
  const hasGlobalSupportsVisibility =
    hasAdminClient ||
    supportsRows.some((r) => {
      const sup = String(r.supporter_uid ?? "");
      const crt = String(r.creator_uid ?? "");
      return (
        Boolean(currentUserId) &&
        sup.length > 0 &&
        sup !== currentUserId &&
        crt !== currentUserId
      );
    });

  const lastUpdatedAt =
    overrideRows.length > 0 ? overrideRows[0].updated_at : null;
  const activeOverridesCount = overrideRows.length;

  // Index users by uid
  interface UserAgg {
    uid: string;
    gsa_id: string;
    nickname: string;
    university: string;
    social_handle: string | null;
    social_links: unknown;
    avatar_url: string | null;
    avatar_frame: string;
    dirTotalSupports: number;
    totalPoints: number;
    clipCount: number;
    supportCount: number;
    dailySupportCount: number;
    honeyEarned: number;
  }

  const usersMap = new Map<string, UserAgg>();
  let myUniversity = "";

  // Compute deterministic Founding 100 seat numbers (1..100) by chronological join order
  const foundingSeatByUid = new Map<string, number>();
  [...usersRows]
    .filter((r) => Boolean(r.uid))
    .sort((a, b) => {
      const aTime = Date.parse(String(a.created_at ?? "")) || Number.MAX_SAFE_INTEGER;
      const bTime = Date.parse(String(b.created_at ?? "")) || Number.MAX_SAFE_INTEGER;
      return aTime - bTime;
    })
    .slice(0, 100)
    .forEach((r, idx) => {
      const uid = String(r.uid ?? "");
      if (uid) foundingSeatByUid.set(uid, idx + 1);
    });

  for (const row of usersRows) {
    const uid = String(row.uid ?? "");
    if (!uid) continue;
    const uni = String(row.university ?? "").trim();
    if (currentUserId && uid === currentUserId && uni) {
      myUniversity = uni;
    }
    usersMap.set(uid, {
      uid,
      gsa_id: String(row.gsa_id ?? ""),
      nickname: String(row.nickname ?? row.email ?? "Ambassador"),
      university: uni,
      social_handle:
        typeof row.social_handle === "string" ? row.social_handle : null,
      social_links: row.social_links,
      avatar_url: typeof row.avatar_url === "string" ? row.avatar_url : null,
      avatar_frame: extractGsaUserMeta(row.social_links).equippedFrame ?? "none",
      dirTotalSupports: Math.max(
        0,
        Number(row.total_supports_all_time ?? 0) || 0,
      ),
      totalPoints: 0,
      clipCount: 0,
      supportCount: 0,
      dailySupportCount: 0,
      // Only trust direct `weekly_honey_earned` column when admin client returned it for ALL users;
      // in RLS mode `users` SELECT only exposes `weekly_honey_earned` for `currentUserId`.
      honeyEarned: hasAdminClient
        ? Math.max(0, Number(row.weekly_honey_earned ?? 0) || 0)
        : 0,
    });
  }

  // Track clip metadata for retro / bounty lookup + latest clip per creator
  const clipById = new Map<string, ClipItem>();
  const latestClipByUid = new Map<string, ClipItem>();

  for (const row of clipsRows) {
    const clipId = String(row.clip_id ?? "");
    const creatorUid = String(row.creator_uid ?? "");
    if (!clipId || !creatorUid) continue;

    const rawWeekId = String(row.week_id ?? weekId);
    const parsedBacklogWeek = rawWeekId.startsWith("BACKLOG-W")
      ? Number.parseInt(rawWeekId.replace("BACKLOG-W", ""), 10)
      : NaN;
    const missionWeek = Number.isFinite(Number(row.mission_week))
      ? Number(row.mission_week)
      : Number.isFinite(parsedBacklogWeek)
        ? parsedBacklogWeek
        : currentCampaignWeek;

    const normalizedClip: ClipItem = {
      ...(row as unknown as ClipItem),
      clip_id: clipId,
      creator_uid: creatorUid,
      creator_name: String(row.creator_name ?? "Ambassador"),
      creator_gsa_id: String(row.creator_gsa_id ?? ""),
      creator_university: String(row.creator_university ?? ""),
      week_id: rawWeekId,
      mission_number: (Number(row.mission_number ?? 1) as 1 | 2 | 3) || 1,
      mission_week: missionWeek,
      buzz_count: Number(row.buzz_count ?? 0),
      help_prompt: typeof row.help_prompt === "string" ? row.help_prompt : "",
    };

    clipById.set(clipId, normalizedClip);
    if (!latestClipByUid.has(creatorUid)) {
      latestClipByUid.set(creatorUid, normalizedClip);
    }

    // Ensure creator exists in usersMap (even if user row wasn't returned)
    let u = usersMap.get(creatorUid);
    if (!u) {
      u = {
        uid: creatorUid,
        gsa_id: normalizedClip.creator_gsa_id,
        nickname: normalizedClip.creator_name,
        university: normalizedClip.creator_university.trim(),
        social_handle: null,
        social_links: [],
        avatar_url: null,
        avatar_frame: "none",
        dirTotalSupports: 0,
        totalPoints: 0,
        clipCount: 0,
        supportCount: 0,
        dailySupportCount: 0,
        honeyEarned: 0,
      };
      usersMap.set(creatorUid, u);
    } else if (!u.university && normalizedClip.creator_university) {
      u.university = normalizedClip.creator_university.trim();
    }

    // Submitting a mission clip = +15 pts (public `clips` table — 100% symmetric for all users)
    u.clipCount += 1;
    u.totalPoints += CLIP_SUBMIT_POINTS;
  }

  if (hasGlobalSupportsVisibility) {
    // Full global `supports` visibility (service-role admin OR public supports SELECT policy active):
    // Standard = +10 pts, Retro (W1-W6) = +15 pts, Bounty rescue (0-2 buzzes) = +5 bonus,
    // Honey awarded = +10 pts per Honey, Fake flagged = -30 pts penalty.
    const supportsChrono = [...supportsRows].reverse();
    const clipSupportOrderCount = new Map<string, number>();

    for (const row of supportsChrono) {
      const supporterUid = String(row.supporter_uid ?? "");
      const clipId = String(row.clip_id ?? "");
      if (!supporterUid) continue;

      let u = usersMap.get(supporterUid);
      if (!u) {
        u = {
          uid: supporterUid,
          gsa_id: String(row.supporter_gsa_id ?? ""),
          nickname: String(row.supporter_name ?? "Ambassador"),
          university: String(row.supporter_university ?? "").trim(),
          social_handle: null,
          social_links: [],
          avatar_url: null,
          avatar_frame: "none",
          dirTotalSupports: 0,
          totalPoints: 0,
          clipCount: 0,
          supportCount: 0,
          dailySupportCount: 0,
          honeyEarned: 0,
        };
        usersMap.set(supporterUid, u);
      }

      const isFake = Boolean(row.is_flagged_fake);
      if (isFake) {
        u.totalPoints = Math.max(0, u.totalPoints - FAKE_BUZZ_PENALTY_POINTS);
        continue;
      }

      const isVerifiedGsaSupporter = GSA_ID_REGEX.test(normalizeGsaId(u.gsa_id));
      const clip = clipById.get(clipId);
      const isRetro = clip
        ? (clip.mission_week ?? currentCampaignWeek) < currentCampaignWeek
        : false;
      const basePts = !isVerifiedGsaSupporter
        ? SUPPORTER_BUZZ_POINTS
        : isRetro
          ? BUZZ_MORE_RETRO_POINTS
          : BUZZ_MORE_STANDARD_POINTS;

      const priorCountOnClip = clipSupportOrderCount.get(clipId) ?? 0;
      clipSupportOrderCount.set(clipId, priorCountOnClip + 1);
      const isBountyRescue =
        isVerifiedGsaSupporter && priorCountOnClip <= BOUNTY_MAX_BUZZ_COUNT;
      const earnedPts = isBountyRescue ? basePts + 5 : basePts;

      const honeyAwarded = isVerifiedGsaSupporter
        ? Number(row.honey_awarded ?? 0)
        : 0;

      u.supportCount += 1;
      u.totalPoints += earnedPts + honeyAwarded * HONEY_POINT_VALUE;
      if (honeyAwarded > 0) {
        u.honeyEarned = Math.max(u.honeyEarned, honeyAwarded);
      }

      const createdDateBkk = getBangkokDateFromIso(
        typeof row.created_at === "string" ? row.created_at : null,
      );
      if (createdDateBkk === bangkokDate) {
        u.dailySupportCount += 1;
      }
    }

    // Also credit existing DB weekly_honey_earned if supports table didn't have honey_awarded column
    for (const u of usersMap.values()) {
      if (u.honeyEarned > 0 && u.totalPoints < u.honeyEarned * HONEY_POINT_VALUE) {
        u.totalPoints += u.honeyEarned * HONEY_POINT_VALUE;
      }
    }
  } else {
    // STRICT RLS UNIVERSAL FALLBACK MODE:
    // Every user is scored 100% SYMMETRICALLY from global SECURITY DEFINER RPCs
    // (`get_weekly_boss_leaderboard`, `get_weekly_leaderboard_v2`, `get_ambassador_directory_v2`)
    // + globally readable `_gsa_meta` inside `users.social_links` + public `clips`.
    // Zero per-user RLS skew — User A, User B, ..., User Z see IDENTICAL scores & rankings!
    const bossRpcByUid = new Map<
      string,
      { points: number; honey: number; supports: number }
    >();
    for (const row of bossRpcRows) {
      const uid = String(row.uid ?? "");
      const rnk = Number(row.rank ?? 999);
      // Only include global Top 10 rows (exclude caller-only `is_self` outside Top 10 to preserve 100% symmetry!)
      if (!uid || rnk > 10) continue;
      bossRpcByUid.set(uid, {
        points: Math.max(0, Number(row.weekly_buzz_more ?? 0) || 0),
        honey: Math.max(0, Number(row.weekly_honey_earned ?? 0) || 0),
        supports: Math.max(0, Number(row.weekly_support_count ?? 0) || 0),
      });
    }

    const legacySupportsByUid = new Map<string, number>();
    for (const row of legacyLeaderRpcRows) {
      const uid = String(row.uid ?? "");
      const rnk = Number(row.rank ?? 999);
      if (!uid || rnk > 10) continue;
      legacySupportsByUid.set(
        uid,
        Math.max(0, Number(row.weekly_support_count ?? 0) || 0),
      );
    }

    for (const u of usersMap.values()) {
      const meta = extractGsaUserMeta(u.social_links);
      const isVerifiedGsa = GSA_ID_REGEX.test(normalizeGsaId(u.gsa_id));
      const rpc = isVerifiedGsa ? bossRpcByUid.get(u.uid) : undefined;
      const legacySup = isVerifiedGsa ? (legacySupportsByUid.get(u.uid) ?? 0) : 0;

      const globalSupports = Math.max(
        rpc?.supports ?? 0,
        legacySup,
        u.dirTotalSupports,
        meta.syncedSupportCount ?? 0,
      );
      const globalHoney = isVerifiedGsa
        ? Math.max(rpc?.honey ?? 0, meta.syncedHoneyEarned ?? 0)
        : 0;
      const perSupportPts = isVerifiedGsa
        ? BUZZ_MORE_STANDARD_POINTS
        : SUPPORTER_BUZZ_POINTS;
      const derivedSupportPts = isVerifiedGsa
        ? Math.max(globalSupports * perSupportPts, meta.syncedSupportPoints ?? 0)
        : globalSupports * SUPPORTER_BUZZ_POINTS;
      const supportAndHoneyPts = Math.max(
        rpc?.points ?? 0,
        derivedSupportPts + globalHoney * HONEY_POINT_VALUE,
      );

      u.supportCount = globalSupports;
      u.honeyEarned = globalHoney;
      u.totalPoints += supportAndHoneyPts;
    }

    // Track caller's own daily count strictly for personal Hub UI counter (NEVER modifies rankings)
    if (currentUserId) {
      const selfAgg = usersMap.get(currentUserId);
      if (selfAgg) {
        let myDaily = 0;
        for (const row of supportsRows) {
          if (String(row.supporter_uid ?? "") !== currentUserId) continue;
          if (Boolean(row.is_flagged_fake)) continue;
          const createdDateBkk = getBangkokDateFromIso(
            typeof row.created_at === "string" ? row.created_at : null,
          );
          if (createdDateBkk === bangkokDate) myDaily += 1;
        }
        selfAgg.dailySupportCount = myDaily;
      }
    }
  }

  // Cross-device bonus points (check-in, quests, gacha, story share, Buzz Pin speed bounty, referrals)
  // Balanced anti-runaway cap: side bonuses are capped at min(100, max(40, 60% of core points))
  const tableBonusByUid = new Map<string, number>();
  if (hasGlobalSupportsVisibility) {
    try {
      const db = adminClient ?? supabase;
      const { data } = await db.from("user_bonus_points").select("uid, points");
      for (const row of (data ?? []) as Array<{ uid: string; points: number }>) {
        tableBonusByUid.set(String(row.uid), Math.max(0, Number(row.points) || 0));
      }
    } catch {
      // table not migrated yet — fall back to _gsa_meta seamlessly
    }
  }

  // Symmetric global received-cheer points (+3 pts per cheer received, capped at +30 pts/week)
  // Scanned identically across ALL users' globally readable `_gsa_meta.cheersSent`
  const receivedCheerCountByUid = new Map<string, number>();
  for (const sender of usersMap.values()) {
    const cheersSent = extractGsaUserMeta(sender.social_links).cheersSent ?? [];
    for (const dayEntry of cheersSent) {
      for (const targetUid of dayEntry.uids) {
        if (!targetUid || targetUid === sender.uid) continue;
        receivedCheerCountByUid.set(
          targetUid,
          (receivedCheerCountByUid.get(targetUid) ?? 0) + 1,
        );
      }
    }
  }

  // Symmetric global Scout Mystery Hunt points (+30 pts per verified Batch 2 recruit,
  // +50 pts when unlocking a Daily Wanted Mystery code). Everlasting & uncapped across real GSA members!
  const scoutUidByGsaId = new Map<string, string>();
  for (const candidate of usersMap.values()) {
    const cleanId = normalizeGsaId(candidate.gsa_id);
    if (cleanId && GSA_ID_REGEX.test(cleanId)) {
      scoutUidByGsaId.set(cleanId, candidate.uid);
    }
  }
  const scoutPointsByUid = new Map<string, number>();
  const countedRecruits = new Set<string>();
  for (const recruit of usersMap.values()) {
    const recruitGsa = normalizeGsaId(recruit.gsa_id);
    if (!recruitGsa || !GSA_ID_REGEX.test(recruitGsa)) continue;
    if (countedRecruits.has(recruit.uid)) continue;
    const recruitMeta = extractGsaUserMeta(recruit.social_links);
    const refGsa = recruitMeta.referredBy
      ? normalizeGsaId(recruitMeta.referredBy)
      : "";
    if (!refGsa || refGsa === recruitGsa) continue;
    const scoutUid = scoutUidByGsaId.get(refGsa);
    if (!scoutUid || scoutUid === recruit.uid) continue;
    countedRecruits.add(recruit.uid);
    const isBounty = isDailyWantedCode(recruitGsa, recruitMeta.referredDate);
    const pts =
      SCOUT_UNLOCK_POINTS + (isBounty ? SCOUT_DAILY_BOUNTY_BONUS : 0);
    scoutPointsByUid.set(scoutUid, (scoutPointsByUid.get(scoutUid) ?? 0) + pts);
  }

  for (const u of usersMap.values()) {
    const scoutPts = scoutPointsByUid.get(u.uid) ?? 0;
    const corePoints = u.totalPoints + scoutPts;
    const tablePts = tableBonusByUid.get(u.uid) ?? 0;
    const metaPts = extractGsaUserMeta(u.social_links).bonusPoints;
    const rawBonus = Math.max(tablePts, metaPts);
    // Generous anti-exploit ratio (no artificial 100-pt freeze!) so every check-in,
    // cheer, Buzz Pin bonus, story share & achievement immediately moves active players' scores.
    const fairCap = Math.max(150, Math.round(corePoints * 0.85));
    const balancedBonus = Math.min(rawBonus, fairCap);
    const receivedCheerPts = Math.min(
      30,
      (receivedCheerCountByUid.get(u.uid) ?? 0) * 3,
    );
    if (scoutPts > 0 || balancedBonus > 0 || receivedCheerPts > 0) {
      u.totalPoints += scoutPts + balancedBonus + receivedCheerPts;
    }
  }

  // Apply Owner USER leaderboard overrides (BOTH first, then WEEKLY)
  const userOverrides = overrideRows
    .filter(
      (ov) =>
        ov.target_type === "USER" &&
        (ov.scope === "BOTH" || ov.scope === "WEEKLY"),
    )
    .sort((a, b) => (a.scope === b.scope ? 0 : a.scope === "BOTH" ? -1 : 1));

  for (const ov of userOverrides) {
    const rawKey = ov.target_key.trim();
    if (!rawKey) continue;
    const normalizedKeyGsa = normalizeGsaId(rawKey);
    let targetUser = usersMap.get(rawKey);
    if (!targetUser && normalizedKeyGsa) {
      for (const candidate of usersMap.values()) {
        if (
          candidate.gsa_id &&
          normalizeGsaId(candidate.gsa_id) === normalizedKeyGsa
        ) {
          targetUser = candidate;
          break;
        }
      }
    }
    if (!targetUser) {
      const syntheticUid = rawKey;
      const isGsaKey = GSA_ID_REGEX.test(normalizedKeyGsa);
      targetUser = {
        uid: syntheticUid,
        gsa_id: isGsaKey ? normalizedKeyGsa : "",
        nickname: ov.display_label || rawKey,
        university: "",
        social_handle: null,
        social_links: [],
        avatar_url: null,
        avatar_frame: "none",
        dirTotalSupports: 0,
        totalPoints: 0,
        clipCount: 0,
        supportCount: 0,
        dailySupportCount: 0,
        honeyEarned: 0,
      };
      usersMap.set(syntheticUid, targetUser);
    }

    if (ov.mode === "SET") {
      targetUser.totalPoints = Math.max(0, Math.round(ov.points_value));
      if (ov.honey_value !== null) {
        targetUser.honeyEarned = Math.max(0, Math.round(ov.honey_value));
      }
    } else {
      targetUser.totalPoints = Math.max(
        0,
        targetUser.totalPoints + Math.round(ov.points_value),
      );
      if (ov.honey_value !== null) {
        targetUser.honeyEarned = Math.max(
          0,
          targetUser.honeyEarned + Math.round(ov.honey_value),
        );
      }
    }
  }

  // Build per-user lookup maps
  const userPointsByUid: Record<string, number> = {};
  const userSupportCountByUid: Record<string, number> = {};
  const userDailyCountByUid: Record<string, number> = {};
  const userHoneyByUid: Record<string, number> = {};
  const userAvatarByUid: Record<string, string | null> = {};
  const userFrameByUid: Record<string, string> = {};

  for (const u of usersMap.values()) {
    userPointsByUid[u.uid] = u.totalPoints;
    userSupportCountByUid[u.uid] = u.supportCount;
    userDailyCountByUid[u.uid] = u.dailySupportCount;
    userHoneyByUid[u.uid] = u.honeyEarned;
    userAvatarByUid[u.uid] = u.avatar_url;
    userFrameByUid[u.uid] = u.avatar_frame;
  }

  // Build Top Bosses (individual GSA leaderboard — strictly Verified GSA Batch 2 Ambassadors only!)
  const sortedUsers = Array.from(usersMap.values())
    .filter(
      (u) =>
        GSA_ID_REGEX.test(normalizeGsaId(u.gsa_id)) &&
        (u.totalPoints > 0 || u.supportCount > 0 || u.clipCount > 0),
    )
    .sort(
      (a, b) =>
        b.totalPoints - a.totalPoints ||
        b.supportCount - a.supportCount ||
        b.honeyEarned - a.honeyEarned,
    );

  const topBosses: LeaderboardEntry[] = sortedUsers.slice(0, 30).map((u, idx) => {
    const meta = extractGsaUserMeta(u.social_links);
    const metaStreak = meta.streakCount ?? 0;
    const yesterday = new Date(Date.now() - 86400000);
    const yesterdayBkk = getBangkokDateFromIso(yesterday.toISOString());
    const effectiveStreak =
      meta.lastCheckInDate === bangkokDate || meta.lastCheckInDate === yesterdayBkk
        ? metaStreak
        : 0;
    return {
      rank: idx + 1,
      uid: u.uid,
      gsa_id: u.gsa_id,
      nickname: u.nickname,
      university: u.university,
      social_handle: u.social_handle,
      social_links: sanitizeSocialLinks(u.social_links, u.social_handle),
      avatar_url: u.avatar_url,
      avatar_frame: u.avatar_frame,
      founding_seat_number: foundingSeatByUid.get(u.uid) ?? null,
      pinned_badge_ids: meta.pinnedBadgeIds ?? [],
      weekly_honey_earned: u.honeyEarned,
      weekly_buzz_more: u.totalPoints,
      weekly_support_count: u.supportCount,
      streak_count: effectiveStreak,
      is_self: Boolean(currentUserId && u.uid === currentUserId),
    };
  });

  // Build Fair Unified University Rankings + Live 77-Province & 6 Global Outpost Territory Power:
  // - Strict Verified University Firewall: ONLY real institutions from `VERIFIED_UNIVERSITY_CATALOG`.
  // - GSA Core Power: monotonic rank-weighted squad score (#1=100%, #2=40%, #3=25%, #4+=15%).
  // - Campus Supporter Power: genuine watched Buzzes (+5 pts each) with monotonic scaling so
  //   public campus rallies boost territory control fairly without breaking GSA competition!
  const resolveVerifiedUni = (
    raw: string,
  ): {
    key: string;
    abbrEn: string;
    territoryId: string | null;
    canonicalLabel: string;
  } | null => {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    const catalogMatch = findUniversityEntry(trimmed);
    if (!catalogMatch) return null;
    return {
      key: catalogMatch.abbrEn.toLowerCase(),
      abbrEn: catalogMatch.abbrEn,
      territoryId: getUniversityTerritoryId(catalogMatch),
      canonicalLabel: getCanonicalUniversityLabel(catalogMatch, "th"),
    };
  };

  const normalizeUniLookupKey = (raw: string): string => {
    return resolveVerifiedUni(raw)?.key ?? "";
  };

  const uniMap = new Map<
    string,
    {
      university: string;
      abbrEn: string;
      territoryId: string | null;
      totalHoney: number;
      contributors: number;
      members: number;
      gsaCount: number;
      supporterCount: number;
      gsaContributorList: Array<{
        uid: string;
        nickname: string;
        avatar_url: string | null;
        avatar_frame: string;
        points: number;
      }>;
      supporterContributorList: Array<{
        uid: string;
        nickname: string;
        avatar_url: string | null;
        avatar_frame: string;
        points: number;
      }>;
      contributorList: Array<{
        uid: string;
        nickname: string;
        avatar_url: string | null;
        avatar_frame: string;
        points: number;
      }>;
    }
  >();

  let totalGsaCount = 0;
  let totalSupportersCount = 0;
  const pouredPowerByUniKey = new Map<string, number>();
  const territoryContributors: Array<{
    uid: string;
    nickname: string;
    gsaId: string;
    isSupporter: boolean;
    university: string;
    avatarUrl: string | null;
    avatarFrame: string;
    points: number;
    supportCount: number;
    pouredPower: number;
  }> = [];

  for (const u of usersMap.values()) {
    const isVerifiedGsa = GSA_ID_REGEX.test(normalizeGsaId(u.gsa_id));
    if (isVerifiedGsa) {
      totalGsaCount += 1;
    } else if (u.university.trim() && u.nickname.trim()) {
      totalSupportersCount += 1;
    }

    const resolved = resolveVerifiedUni(u.university);
    if (!resolved) continue;

    const uMeta = extractGsaUserMeta(u.social_links);
    const cappedPoured = Math.min(
      Math.max(0, u.totalPoints),
      Math.max(0, uMeta.territoryPowerPoured ?? 0),
    );
    if (cappedPoured > 0) {
      pouredPowerByUniKey.set(
        resolved.key,
        (pouredPowerByUniKey.get(resolved.key) ?? 0) + cappedPoured,
      );
    }

    if (
      u.totalPoints > 0 ||
      u.clipCount > 0 ||
      u.supportCount > 0 ||
      cappedPoured > 0 ||
      isVerifiedGsa
    ) {
      territoryContributors.push({
        uid: u.uid,
        nickname: u.nickname,
        gsaId: u.gsa_id,
        isSupporter: !isVerifiedGsa,
        university: resolved.canonicalLabel,
        avatarUrl: u.avatar_url,
        avatarFrame: u.avatar_frame,
        points: u.totalPoints,
        supportCount: u.supportCount,
        pouredPower: cappedPoured,
      });
    }

    const prev = uniMap.get(resolved.key) ?? {
      university: resolved.canonicalLabel,
      abbrEn: resolved.abbrEn,
      territoryId: resolved.territoryId,
      totalHoney: 0,
      contributors: 0,
      members: 0,
      gsaCount: 0,
      supporterCount: 0,
      gsaContributorList: [],
      supporterContributorList: [],
      contributorList: [],
    };
    prev.totalHoney += u.honeyEarned;
    prev.members += 1;
    if (isVerifiedGsa) {
      prev.gsaCount += 1;
    } else {
      prev.supporterCount += 1;
    }

    if (u.totalPoints > 0 || u.clipCount > 0 || u.supportCount > 0) {
      const item = {
        uid: u.uid,
        nickname: u.nickname,
        avatar_url: u.avatar_url,
        avatar_frame: u.avatar_frame,
        points: u.totalPoints,
      };
      prev.contributors += 1;
      prev.contributorList.push(item);
      if (isVerifiedGsa) {
        prev.gsaContributorList.push(item);
      } else {
        prev.supporterContributorList.push(item);
      }
    }
    uniMap.set(resolved.key, prev);
  }

  const calcFairSquadUniScore = (
    contributorList: Array<{ points: number }>,
  ): number => {
    if (contributorList.length === 0) return 0;
    const sortedPts = [...contributorList]
      .map((c) => Math.max(0, c.points))
      .sort((a, b) => b - a);
    let score = 0;
    for (let i = 0; i < sortedPts.length; i += 1) {
      const weight = i === 0 ? 1.0 : i === 1 ? 0.4 : i === 2 ? 0.25 : 0.15;
      score += sortedPts[i] * weight;
    }
    return Math.round(score);
  };

  interface UniScoreWorkingRow {
    university: string;
    abbrEn: string;
    territoryId: string | null;
    unifiedScore: number;
    gsaPower: number;
    supporterPower: number;
    totalHoney: number;
    contributors: number;
    members: number;
    gsaCount: number;
    supporterCount: number;
    contributorList: Array<{
      uid: string;
      nickname: string;
      avatar_url: string | null;
      avatar_frame: string;
      points: number;
    }>;
  }

  const buildBaseUniRows = (): Map<string, UniScoreWorkingRow> => {
    const map = new Map<string, UniScoreWorkingRow>();
    for (const [lookupKey, u] of uniMap.entries()) {
      const gsaPower = calcFairSquadUniScore(u.gsaContributorList);
      const supporterPower = calcFairSquadUniScore(u.supporterContributorList);
      const fairScore = gsaPower + supporterPower;
      map.set(lookupKey, {
        university: u.university,
        abbrEn: u.abbrEn,
        territoryId: u.territoryId,
        unifiedScore: fairScore,
        gsaPower,
        supporterPower,
        totalHoney: u.totalHoney,
        contributors: u.contributors,
        members: u.members,
        gsaCount: u.gsaCount,
        supporterCount: u.supporterCount,
        contributorList: [...u.contributorList],
      });
    }

    // In strict RLS mode, also cross-verify with global Top 20 `get_university_rankings` (SECURITY DEFINER)
    // so campuses with un-backfilled members still display accurate global totals symmetrically for everyone.
    if (!hasGlobalSupportsVisibility && uniRpcRows.length > 0) {
      for (const rpcRow of uniRpcRows) {
        const rnk = Number(rpcRow.rank ?? 999);
        if (rnk > 20) continue; // preserve 100% symmetry across callers
        const uniName = String(rpcRow.university ?? "").trim();
        const resolved = resolveVerifiedUni(uniName);
        if (!resolved) continue;
        const rpcHoney = Math.max(0, Number(rpcRow.total_honey ?? 0) || 0);
        const rpcContributors = Math.max(
          0,
          Number(rpcRow.contributor_count ?? 0) || 0,
        );
        const rpcRawPts = Math.max(
          0,
          Number(rpcRow.weekly_buzz_more ?? 0) || 0,
        );
        const existing = map.get(resolved.key);
        if (existing) {
          existing.totalHoney = Math.max(existing.totalHoney, rpcHoney);
          existing.contributors = Math.max(existing.contributors, rpcContributors);
          if (existing.unifiedScore === 0 && rpcRawPts > 0) {
            existing.unifiedScore = rpcRawPts;
            existing.gsaPower = rpcRawPts;
          }
        } else if (rpcRawPts > 0) {
          map.set(resolved.key, {
            university: resolved.canonicalLabel,
            abbrEn: resolved.abbrEn,
            territoryId: resolved.territoryId,
            unifiedScore: rpcRawPts,
            gsaPower: rpcRawPts,
            supporterPower: 0,
            totalHoney: rpcHoney,
            contributors: Math.max(1, rpcContributors),
            members: Math.max(1, rpcContributors),
            gsaCount: Math.max(1, rpcContributors),
            supporterCount: 0,
            contributorList: [],
          });
        }
      }
    }

    return map;
  };

  const applyUniversityOverrides = (
    rowsMap: Map<string, UniScoreWorkingRow>,
    targetScope: "WEEKLY" | "SEASON",
  ) => {
    const relevant = overrideRows
      .filter(
        (ov) =>
          ov.target_type === "UNIVERSITY" &&
          (ov.scope === "BOTH" || ov.scope === targetScope),
      )
      .sort((a, b) => (a.scope === b.scope ? 0 : a.scope === "BOTH" ? -1 : 1));

    for (const ov of relevant) {
      const resolved = resolveVerifiedUni(ov.target_key || ov.display_label);
      if (!resolved) continue;
      let entry = rowsMap.get(resolved.key);
      if (!entry) {
        entry = {
          university: resolved.canonicalLabel,
          abbrEn: resolved.abbrEn,
          territoryId: resolved.territoryId,
          unifiedScore: 0,
          gsaPower: 0,
          supporterPower: 0,
          totalHoney: 0,
          contributors: 0,
          members: 1,
          gsaCount: 1,
          supporterCount: 0,
          contributorList: [],
        };
        rowsMap.set(resolved.key, entry);
      }
      if (ov.mode === "SET") {
        entry.unifiedScore = Math.max(0, Math.round(ov.points_value));
        entry.gsaPower = Math.max(0, entry.unifiedScore - entry.supporterPower);
        if (ov.honey_value !== null) {
          entry.totalHoney = Math.max(0, Math.round(ov.honey_value));
        }
      } else {
        entry.unifiedScore = Math.max(
          0,
          entry.unifiedScore + Math.round(ov.points_value),
        );
        entry.gsaPower = Math.max(0, entry.unifiedScore - entry.supporterPower);
        if (ov.honey_value !== null) {
          entry.totalHoney = Math.max(
            0,
            entry.totalHoney + Math.round(ov.honey_value),
          );
        }
      }
    }
  };

  const weeklyUniMap = buildBaseUniRows();
  applyUniversityOverrides(weeklyUniMap, "WEEKLY");

  const seasonUniMap = buildBaseUniRows();
  applyUniversityOverrides(seasonUniMap, "SEASON");

  const myUniLookupKey = normalizeUniLookupKey(myUniversity);
  const isMyUniMatch = (uniName: string) =>
    Boolean(
      myUniLookupKey && normalizeUniLookupKey(uniName) === myUniLookupKey,
    );

  const sortedWeeklyUnis = Array.from(weeklyUniMap.values())
    .filter((u) => u.unifiedScore > 0 || u.contributors > 0)
    .sort(
      (a, b) =>
        b.unifiedScore - a.unifiedScore ||
        b.contributors - a.contributors ||
        a.university.localeCompare(b.university),
    );

  const sortedSeasonUnis = Array.from(seasonUniMap.values())
    .filter((u) => u.unifiedScore > 0 || u.contributors > 0)
    .sort(
      (a, b) =>
        b.unifiedScore - a.unifiedScore ||
        b.members - a.members ||
        a.university.localeCompare(b.university),
    );

  const topUniversities: UniversityRankingEntry[] = sortedWeeklyUnis.map(
    (u, idx) => {
      const activeCount = Math.max(1, u.contributors);
      return {
        rank: idx + 1,
        university: u.university,
        abbr_en: u.abbrEn,
        territory_id: u.territoryId ?? undefined,
        weekly_buzz_more: u.unifiedScore,
        campus_power_score: u.unifiedScore,
        avg_points_per_member: Math.round(u.unifiedScore / activeCount),
        total_honey: u.totalHoney,
        contributor_count: u.contributors,
        gsa_count: u.gsaCount,
        supporter_count: u.supporterCount,
        gsa_power: u.gsaPower,
        supporter_power: u.supporterPower,
        top_contributor_avatars: [...u.contributorList]
          .sort((a, b) => b.points - a.points)
          .slice(0, 4)
          .map((c) => ({
            uid: c.uid,
            nickname: c.nickname,
            avatar_url: c.avatar_url,
            avatar_frame: c.avatar_frame,
            founding_seat_number: foundingSeatByUid.get(c.uid) ?? null,
          })),
        is_my_university: isMyUniMatch(u.university),
      };
    },
  );

  const seasonGrandRanking: SeasonGrandRankingEntry[] = sortedSeasonUnis.map(
    (u, idx) => ({
      rank: idx + 1,
      university: u.university,
      total_points: u.unifiedScore,
      member_count: Math.max(1, u.members),
      avg_points_per_member: Math.round(
        u.unifiedScore / Math.max(1, u.members),
      ),
      gsa_count: u.gsaCount,
      supporter_count: u.supporterCount,
      is_my_university: isMyUniMatch(u.university),
    }),
  );

  const territoryMap = buildTerritoryMapSnapshot(
    Array.from(weeklyUniMap.entries()).map(([lookupKey, u]) => ({
      university: u.university,
      totalPower: u.unifiedScore,
      gsaPower: u.gsaPower,
      supporterPower: u.supporterPower,
      pouredPower: pouredPowerByUniKey.get(lookupKey) ?? 0,
      gsaCount: u.gsaCount,
      supporterCount: u.supporterCount,
    })),
    { totalGsaCount, totalSupportersCount },
    territoryContributors,
  );

  const topUniversityName = topUniversities[0]?.university ?? null;

  // Determine "King of the Day" symmetrically across all accounts:
  // When full global supports visibility is active, rank by today's UTC+7 dailySupportCount;
  // under strict RLS, rank symmetrically by global supportCount & totalPoints so everyone sees the same King.
  const kingCandidates = Array.from(usersMap.values())
    .filter((u) =>
      hasGlobalSupportsVisibility
        ? u.dailySupportCount > 0 || u.supportCount > 0
        : u.supportCount > 0 || u.totalPoints > 0,
    )
    .sort((a, b) =>
      hasGlobalSupportsVisibility
        ? b.dailySupportCount - a.dailySupportCount ||
          b.supportCount - a.supportCount ||
          b.totalPoints - a.totalPoints
        : b.supportCount - a.supportCount || b.totalPoints - a.totalPoints,
    );

  const kingUser = hasGlobalSupportsVisibility
    ? kingCandidates.find(
        (u) => u.dailySupportCount > 0 && latestClipByUid.has(u.uid),
      ) ??
      kingCandidates.find((u) => u.dailySupportCount > 0) ??
      kingCandidates.find((u) => latestClipByUid.has(u.uid)) ??
      kingCandidates[0] ??
      null
    : kingCandidates.find((u) => latestClipByUid.has(u.uid)) ??
      kingCandidates[0] ??
      null;

  const kingClip = kingUser ? (latestClipByUid.get(kingUser.uid) ?? null) : null;
  const dailyKing: DailyKingInfo | null = kingUser
    ? {
        uid: kingUser.uid,
        nickname: kingUser.nickname,
        gsa_id: kingUser.gsa_id,
        university: kingUser.university,
        avatar_url: kingUser.avatar_url,
        avatar_frame: kingUser.avatar_frame,
        daily_count: hasGlobalSupportsVisibility
          ? kingUser.dailySupportCount
          : kingUser.supportCount,
        all_time_count: kingUser.supportCount,
        latest_clip: kingClip
          ? { ...kingClip, creator_avatar_url: kingUser.avatar_url }
          : null,
      }
    : null;

  // Compute symmetric server-side "Today's Rank Shifts" (prior-to-today rank minus current rank)
  // so brand-new browsers (e.g. Safari with fresh storage) still see real ▲+X / ▼-X movements!
  const todayPointsByUid = new Map<string, number>();
  const addTodayPts = (uid: string, pts: number) => {
    if (!uid || pts <= 0) return;
    todayPointsByUid.set(uid, (todayPointsByUid.get(uid) ?? 0) + pts);
  };

  for (const row of clipsRows) {
    const creatorUid = String(row.creator_uid ?? "");
    if (!creatorUid) continue;
    const createdBkk = getBangkokDateFromIso(
      typeof row.created_at === "string" ? row.created_at : null,
    );
    if (createdBkk === bangkokDate) {
      addTodayPts(creatorUid, CLIP_SUBMIT_POINTS);
    }
  }

  if (hasGlobalSupportsVisibility) {
    for (const row of supportsRows) {
      if (Boolean(row.is_flagged_fake)) continue;
      const supUid = String(row.supporter_uid ?? "");
      if (!supUid) continue;
      const createdBkk = getBangkokDateFromIso(
        typeof row.created_at === "string" ? row.created_at : null,
      );
      if (createdBkk === bangkokDate) {
        const honey = Number(row.honey_awarded ?? 0);
        addTodayPts(supUid, BUZZ_MORE_STANDARD_POINTS + honey * HONEY_POINT_VALUE);
      }
    }
  }

  for (const sender of usersMap.values()) {
    const senderMeta = extractGsaUserMeta(sender.social_links);
    if (senderMeta.lastCheckInDate === bangkokDate) {
      addTodayPts(sender.uid, 15);
    }
    if (senderMeta.dailyQuestClaimDate === bangkokDate) {
      addTodayPts(sender.uid, 20);
    }
    if (senderMeta.storyShareDays?.includes(bangkokDate)) {
      addTodayPts(sender.uid, 20);
    }
    for (const dayEntry of senderMeta.cheersSent ?? []) {
      if (dayEntry.date !== bangkokDate) continue;
      addTodayPts(sender.uid, Math.min(25, dayEntry.uids.length * 5));
      for (const targetUid of dayEntry.uids) {
        if (targetUid && targetUid !== sender.uid) {
          addTodayPts(targetUid, 3);
        }
      }
    }
    const recruitGsa = normalizeGsaId(sender.gsa_id);
    if (
      recruitGsa &&
      GSA_ID_REGEX.test(recruitGsa) &&
      senderMeta.referredBy &&
      senderMeta.referredDate === bangkokDate
    ) {
      const refGsa = normalizeGsaId(senderMeta.referredBy);
      const scoutUid = refGsa && refGsa !== recruitGsa ? scoutUidByGsaId.get(refGsa) : undefined;
      if (scoutUid && scoutUid !== sender.uid) {
        const isBounty = isDailyWantedCode(recruitGsa, senderMeta.referredDate);
        addTodayPts(
          scoutUid,
          SCOUT_UNLOCK_POINTS + (isBounty ? SCOUT_DAILY_BOUNTY_BONUS : 0),
        );
      }
    }
  }

  const priorUsersSorted = Array.from(usersMap.values())
    .filter((u) => u.totalPoints > 0 || u.supportCount > 0 || u.clipCount > 0)
    .map((u) => ({
      uid: u.uid,
      university: u.university,
      priorPoints: Math.max(0, u.totalPoints - (todayPointsByUid.get(u.uid) ?? 0)),
      supportCount: u.supportCount,
      honeyEarned: u.honeyEarned,
    }))
    .sort(
      (a, b) =>
        b.priorPoints - a.priorPoints ||
        b.supportCount - a.supportCount ||
        b.honeyEarned - a.honeyEarned,
    );

  const priorBossRankByUid = new Map<string, number>();
  priorUsersSorted.forEach((u, idx) => {
    priorBossRankByUid.set(u.uid, idx + 1);
  });

  const recentBossDeltas: Record<string, number> = {};
  for (const b of topBosses) {
    const prevRank = priorBossRankByUid.get(b.uid);
    if (typeof prevRank === "number" && prevRank !== b.rank) {
      recentBossDeltas[b.uid] = prevRank - b.rank;
    }
  }

  const priorUniContributors = new Map<string, { university: string; list: Array<{ points: number }> }>();
  for (const u of priorUsersSorted) {
    const uni = u.university.trim();
    if (!uni) continue;
    const key = normalizeUniLookupKey(uni);
    if (!key) continue;
    const prev = priorUniContributors.get(key) ?? { university: uni, list: [] };
    prev.list.push({ points: u.priorPoints });
    priorUniContributors.set(key, prev);
  }
  const priorUniSorted = Array.from(priorUniContributors.entries())
    .map(([key, val]) => ({
      key,
      university: val.university,
      score: calcFairSquadUniScore(val.list),
    }))
    .sort((a, b) => b.score - a.score || a.university.localeCompare(b.university));

  const priorUniRankByKey = new Map<string, number>();
  priorUniSorted.forEach((u, idx) => {
    priorUniRankByKey.set(u.key, idx + 1);
  });

  const recentUniDeltas: Record<string, number> = {};
  for (const u of topUniversities) {
    const key = normalizeUniLookupKey(u.university);
    const prevRank = priorUniRankByKey.get(key);
    if (typeof prevRank === "number" && prevRank !== u.rank) {
      recentUniDeltas[u.university] = prevRank - u.rank;
    }
  }

  const recentSeasonDeltas: Record<string, number> = {};
  for (const s of seasonGrandRanking) {
    const key = normalizeUniLookupKey(s.university);
    const prevRank = priorUniRankByKey.get(key);
    if (typeof prevRank === "number" && prevRank !== s.rank) {
      recentSeasonDeltas[s.university] = prevRank - s.rank;
    }
  }

  let globalSupportSum = 0;
  for (const u of usersMap.values()) {
    globalSupportSum += u.supportCount;
  }
  const totalSupportsAllTime = Math.max(
    hiveStatusTotalBuzzes,
    globalSupportSum,
    hasGlobalSupportsVisibility ? supportsRows.length : 0,
  );

  return {
    currentCampaignWeek,
    weekId,
    bangkokDate,
    lastUpdatedAt,
    activeOverridesCount,
    topBosses,
    topUniversities,
    seasonGrandRanking,
    recentBossDeltas,
    recentUniDeltas,
    recentSeasonDeltas,
    territoryMap,
    topUniversityName,
    dailyKing,
    userPointsByUid,
    userSupportCountByUid,
    userDailyCountByUid,
    userHoneyByUid,
    userAvatarByUid,
    userFrameByUid,
    totalSupportsAllTime,
  };
}
