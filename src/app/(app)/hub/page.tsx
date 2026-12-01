import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { CURRENT_CAMPAIGN_WEEK, getBangkokWeekId } from "@/lib/buzz";
import {
  computeUnifiedScoringSnapshot,
  type DailyKingInfo,
} from "@/lib/scoring";
import { BuzzHubLoader } from "@/components/hub/BuzzHubLoader";
import type { UniversityStanding } from "@/components/hub/BuzzerHiveBar";
import { hydrateClipShadowMeta } from "@/lib/shadow-codec";
import type {
  ClipItem,
  HoneyRewardType,
  PlatformType,
  SpotlightClipItem,
  SupportKudosItem,
  SupportSource,
  UniversityRankingEntry,
  WaveClipItem,
  WaveNumber,
} from "@/types/buzz";

export const dynamic = "force-dynamic";

interface RawSupportWithClip {
  support_id: string;
  clip_id: string;
  supporter_uid: string;
  supporter_name: string;
  supporter_gsa_id: string;
  supporter_university?: string | null;
  creator_uid: string;
  week_id: string;
  kudos_message: string;
  source?: string | null;
  watch_duration_sec?: number | null;
  reward_type?: string | null;
  honey_awarded?: number | null;
  is_flagged_fake?: boolean | null;
  created_at: string;
  clips:
    | {
        mission_number: number;
        platform: string;
        video_url: string;
      }
    | Array<{
        mission_number: number;
        platform: string;
        video_url: string;
      }>
    | null;
}

function normalizeClip(row: Record<string, unknown>): ClipItem {
  const rawWeekId = String(row.week_id ?? getBangkokWeekId());
  const parsedBacklogWeek = rawWeekId.startsWith("BACKLOG-W")
    ? Number.parseInt(rawWeekId.replace("BACKLOG-W", ""), 10)
    : NaN;
  const missionWeek = Number.isFinite(Number(row.mission_week))
    ? Number(row.mission_week)
    : Number.isFinite(parsedBacklogWeek)
      ? parsedBacklogWeek
      : CURRENT_CAMPAIGN_WEEK;

  return hydrateClipShadowMeta({
    ...(row as unknown as ClipItem),
    mission_week: missionWeek,
    buzz_count: Number(row.buzz_count ?? 0),
    help_prompt: typeof row.help_prompt === "string" ? row.help_prompt : "",
  });
}

export default async function HubPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/");
  }

  const weekId = getBangkokWeekId();

  let initialQueue: ClipItem[] = [];
  let initialSpotlight: SpotlightClipItem | null = null;
  let initialSpotlightQueue: SpotlightClipItem[] = [];
  let initialWaveFeed: WaveClipItem[] = [];
  let initialTotalBuzzes = 0;
  let initialUniversityStanding: UniversityStanding | null = null;
  let initialTopUniversities: UniversityRankingEntry[] = [];
  let initialRecentKudos: SupportKudosItem[] = [];
  let initialDailyKing: DailyKingInfo | null = null;
  let initialTopUniversityName: string | null = null;
  let initialHelperScoreByUid: Record<string, number> = {};
  let initialSupportedClipIds: string[] = [];

  try {
    const [
      spotlightRes,
      allClipsRes,
      mySupportsRes,
      kudosRes,
      snapshot,
    ] = await Promise.all([
      supabase.rpc("get_active_spotlight"),
      supabase
        .from("clips")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(300),
      supabase
        .from("supports")
        .select("clip_id")
        .eq("supporter_uid", user.id),
      supabase
        .from("supports")
        .select(
          "support_id, clip_id, supporter_uid, supporter_name, supporter_gsa_id, creator_uid, week_id, kudos_message, created_at, clips:clip_id(mission_number, platform, video_url)",
        )
        .eq("creator_uid", user.id)
        .eq("week_id", weekId)
        .order("created_at", { ascending: false })
        .limit(4),
      computeUnifiedScoringSnapshot(supabase, user.id),
    ]);

    const supportedSet = new Set<string>(
      ((mySupportsRes.error ? [] : mySupportsRes.data) ?? []).map((r) =>
        String((r as { clip_id?: unknown }).clip_id ?? ""),
      ),
    );
    initialSupportedClipIds = Array.from(supportedSet);

    const allClips = (
      (allClipsRes.error ? [] : allClipsRes.data) ?? []
    ).map((r) => {
      const normalized = normalizeClip(r as Record<string, unknown>);
      return {
        ...normalized,
        creator_avatar_url:
          normalized.is_shadow_boost
            ? null
            : (snapshot.userAvatarByUid[normalized.creator_uid] ?? null),
        creator_frame:
          normalized.is_shadow_boost
            ? "none"
            : (snapshot.userFrameByUid[normalized.creator_uid] ?? "none"),
      };
    });

    initialDailyKing = snapshot.dailyKing;
    initialTopUniversityName = snapshot.topUniversityName;
    initialTopUniversities = snapshot.topUniversities;
    initialHelperScoreByUid = snapshot.userPointsByUid;
    initialTotalBuzzes = snapshot.totalSupportsAllTime;

    const myUniRow = snapshot.topUniversities.find((u) => u.is_my_university);
    initialUniversityStanding = myUniRow
      ? {
          rank: myUniRow.rank,
          university: myUniRow.university,
          weekly_buzz_more: myUniRow.weekly_buzz_more,
          total_universities: snapshot.topUniversities.length,
        }
      : null;

    // Active Buzz Pin Queue (all active pins for Fair Rotation — client caps visible UI to 1 slot!)
    const spotlightById = new Map<string, SpotlightClipItem>();
    if (!spotlightRes.error && Array.isArray(spotlightRes.data)) {
      for (const spot of spotlightRes.data as SpotlightClipItem[]) {
        if (!spot?.clip_id) continue;
        spotlightById.set(spot.clip_id, {
          ...spot,
          creator_avatar_url:
            snapshot.userAvatarByUid[spot.creator_uid] ?? null,
          creator_frame:
            snapshot.userFrameByUid[spot.creator_uid] ?? "none",
        });
      }
    }
    const nowMs = Date.now();
    for (const c of allClips) {
      if (spotlightById.has(c.clip_id)) continue;
      if (c.spotlight_expires_at) {
        const expMs = Date.parse(c.spotlight_expires_at);
        if (Number.isFinite(expMs) && expMs > nowMs) {
          spotlightById.set(c.clip_id, {
            ...c,
            spotlight_expires_at: c.spotlight_expires_at,
            is_supported_by_me: supportedSet.has(c.clip_id),
            is_own_clip: c.creator_uid === user.id,
          });
        }
      }
    }
    initialSpotlightQueue = Array.from(spotlightById.values()).sort((a, b) => {
      // Closest to completing quota / oldest active first so each pin finishes quickly
      const bDiff = (b.buzz_count ?? 0) - (a.buzz_count ?? 0);
      if (bDiff !== 0) return bDiff;
      return Date.parse(a.created_at) - Date.parse(b.created_at);
    });
    initialSpotlight = initialSpotlightQueue[0] ?? null;

    // Build wave feed with accurate `is_supported_by_me` and `is_own_clip`
    initialWaveFeed = allClips.map((c) => {
      const bz = Number(c.buzz_count ?? 0);
      const wn: WaveNumber = bz >= 30 ? 4 : bz >= 15 ? 3 : bz >= 5 ? 2 : 1;
      return {
        ...c,
        wave_number: wn,
        is_supported_by_me: supportedSet.has(c.clip_id),
        is_own_clip: c.creator_uid === user.id,
      };
    });

    // Focus Queue candidates: peer clips not yet supported by current user
    // Sorted by:
    // 1. Wave 1 (0–4 Buzzes, newest first — with 0–2 2x Bounty naturally leading!)
    // 2. #1 University Priority Buff
    // 3. Creator's total helper/support score descending
    const topUniLower = (initialTopUniversityName ?? "").trim().toLowerCase();
    initialQueue = allClips
      .filter((c) => c.creator_uid !== user.id && !supportedSet.has(c.clip_id))
      .sort((a, b) => {
        const aBounty = a.buzz_count <= 2 ? 0 : 1;
        const bBounty = b.buzz_count <= 2 ? 0 : 1;
        if (aBounty !== bBounty) return aBounty - bBounty;

        const aWave1 = a.buzz_count < 5 ? 0 : 1;
        const bWave1 = b.buzz_count < 5 ? 0 : 1;
        if (aWave1 !== bWave1) return aWave1 - bWave1;

        // Within Wave 1 (0-4), prioritize NEWEST submitted clips first
        if (aWave1 === 0 && bWave1 === 0) {
          const timeDiff =
            new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
          if (timeDiff !== 0) return timeDiff;
        }

        // #1 University Priority Buff after Wave 1
        const aTopUni =
          topUniLower && a.creator_university.trim().toLowerCase() === topUniLower
            ? 0
            : 1;
        const bTopUni =
          topUniLower && b.creator_university.trim().toLowerCase() === topUniLower
            ? 0
            : 1;
        if (aTopUni !== bTopUni) return aTopUni - bTopUni;

        // Helper Priority: creator's total helper/support score descending
        const aHelper = initialHelperScoreByUid[a.creator_uid] ?? 0;
        const bHelper = initialHelperScoreByUid[b.creator_uid] ?? 0;
        if (aHelper !== bHelper) return bHelper - aHelper;

        return (
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        );
      });

    // Recent Kudos with safe fallback
    let rawKudos: RawSupportWithClip[] = [];
    try {
      const kudosExtendedRes = await supabase
        .from("supports")
        .select(
          "support_id, clip_id, supporter_uid, supporter_name, supporter_gsa_id, supporter_university, creator_uid, week_id, kudos_message, source, watch_duration_sec, reward_type, honey_awarded, is_flagged_fake, created_at, clips:clip_id(mission_number, platform, video_url)",
        )
        .eq("creator_uid", user.id)
        .eq("week_id", weekId)
        .order("created_at", { ascending: false })
        .limit(4);

      rawKudos = (
        kudosExtendedRes.error
          ? kudosRes.error
            ? []
            : (kudosRes.data ?? [])
          : (kudosExtendedRes.data ?? [])
      ) as RawSupportWithClip[];
    } catch {
      rawKudos = (
        kudosRes.error ? [] : (kudosRes.data ?? [])
      ) as RawSupportWithClip[];
    }

    initialRecentKudos = rawKudos.map((row) => {
      const joinedClip = Array.isArray(row.clips) ? row.clips[0] : row.clips;
      return {
        support_id: row.support_id,
        clip_id: row.clip_id,
        supporter_uid: row.supporter_uid,
        supporter_name: row.supporter_name,
        supporter_gsa_id: row.supporter_gsa_id,
        supporter_university: row.supporter_university ?? null,
        supporter_avatar_url:
          snapshot.userAvatarByUid[row.supporter_uid] ?? null,
        creator_uid: row.creator_uid,
        week_id: row.week_id,
        kudos_message: row.kudos_message,
        source: (row.source === "DIRECTORY"
          ? "DIRECTORY"
          : "QUEUE") as SupportSource,
        watch_duration_sec: row.watch_duration_sec ?? 25,
        reward_type: (row.reward_type ?? "NONE") as HoneyRewardType,
        honey_awarded: row.honey_awarded ?? 0,
        is_flagged_fake: Boolean(row.is_flagged_fake),
        created_at: row.created_at,
        mission_number: joinedClip?.mission_number as 1 | 2 | 3 | undefined,
        platform: joinedClip?.platform as PlatformType | undefined,
        video_url: joinedClip?.video_url,
      };
    });
  } catch {
    // Safe defaults — never throw 500
  }

  return (
    <BuzzHubLoader
      initialQueue={initialQueue}
      initialSpotlight={initialSpotlight}
      initialSpotlightQueue={initialSpotlightQueue}
      initialWaveFeed={initialWaveFeed}
      initialRecentKudos={initialRecentKudos}
      initialTotalBuzzes={initialTotalBuzzes}
      initialUniversityStanding={initialUniversityStanding}
      initialTopUniversities={initialTopUniversities}
      initialDailyKing={initialDailyKing}
      initialTopUniversityName={initialTopUniversityName}
      initialHelperScoreByUid={initialHelperScoreByUid}
      initialSupportedClipIds={initialSupportedClipIds}
      weekId={weekId}
    />
  );
}
