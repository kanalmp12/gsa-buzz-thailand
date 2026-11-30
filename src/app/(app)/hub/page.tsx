import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { CURRENT_CAMPAIGN_WEEK, getBangkokWeekId } from "@/lib/buzz";
import { BuzzHubLoader } from "@/components/hub/BuzzHubLoader";
import type { UniversityStanding } from "@/components/hub/BuzzerHiveBar";
import type {
  ClipItem,
  HoneyRewardType,
  PlatformType,
  SpotlightClipItem,
  SupportKudosItem,
  SupportSource,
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
  return {
    ...(row as unknown as ClipItem),
    mission_week: Number(row.mission_week ?? CURRENT_CAMPAIGN_WEEK),
    buzz_count: Number(row.buzz_count ?? 0),
    help_prompt: typeof row.help_prompt === "string" ? row.help_prompt : "",
  };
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
  let initialWaveFeed: WaveClipItem[] = [];
  let initialTotalBuzzes = 0;
  let initialUniversityStanding: UniversityStanding | null = null;
  let initialRecentKudos: SupportKudosItem[] = [];

  try {
    const [
      waterfallRes,
      spotlightRes,
      waveFeedRes,
      kudosRes,
      totalBuzzRes,
      uniRankRes,
    ] = await Promise.all([
      supabase.rpc("get_waterfall_queue", {
        p_exclude_ids: [],
        p_limit: 3,
      }),
      supabase.rpc("get_active_spotlight"),
      supabase.rpc("get_wave_feed", {
        p_wave: null,
        p_limit: 16,
      }),
      supabase
        .from("supports")
        .select(
          "support_id, clip_id, supporter_uid, supporter_name, supporter_gsa_id, creator_uid, week_id, kudos_message, created_at, clips:clip_id(mission_number, platform, video_url)",
        )
        .eq("creator_uid", user.id)
        .eq("week_id", weekId)
        .order("created_at", { ascending: false })
        .limit(4),
      supabase
        .from("supports")
        .select("support_id", { count: "exact", head: true }),
      supabase.rpc("get_university_rankings"),
    ]);

    // Queue: waterfall -> legacy RPC -> direct SELECT * fallback
    if (!waterfallRes.error && Array.isArray(waterfallRes.data)) {
      initialQueue = (waterfallRes.data as Array<Record<string, unknown>>).map(
        normalizeClip,
      );
    } else {
      const legacyQueueRes = await supabase.rpc("get_buzz_queue", {
        p_exclude_ids: [],
        p_soft_cap: 5,
        p_limit: 3,
      });
      if (!legacyQueueRes.error && Array.isArray(legacyQueueRes.data)) {
        initialQueue = (
          legacyQueueRes.data as Array<Record<string, unknown>>
        ).map(normalizeClip);
      } else {
        const directQueueRes = await supabase
          .from("clips")
          .select("*")
          .neq("creator_uid", user.id)
          .order("buzz_count", { ascending: true })
          .order("created_at", { ascending: false })
          .limit(3);
        initialQueue = (
          (directQueueRes.error ? [] : directQueueRes.data) as Array<
            Record<string, unknown>
          >
        ).map(normalizeClip);
      }
    }

    // Spotlight (safe null if RPC doesn't exist yet)
    if (!spotlightRes.error && Array.isArray(spotlightRes.data)) {
      const spotlightList = spotlightRes.data as SpotlightClipItem[];
      initialSpotlight = spotlightList[0] ?? null;
    }

    // Wave Feed: RPC -> direct SELECT * fallback
    if (!waveFeedRes.error && Array.isArray(waveFeedRes.data)) {
      initialWaveFeed = (
        waveFeedRes.data as Array<Record<string, unknown>>
      ).map((row) => ({
        ...normalizeClip(row),
        wave_number: Math.min(
          4,
          Math.max(1, Number(row.wave_number ?? 1)),
        ) as WaveNumber,
        is_supported_by_me: Boolean(row.is_supported_by_me),
        is_own_clip: Boolean(row.is_own_clip) || row.creator_uid === user.id,
      }));
    } else {
      const fallbackClipsRes = await supabase
        .from("clips")
        .select("*")
        .order("buzz_count", { ascending: true })
        .order("created_at", { ascending: false })
        .limit(16);

      const rawClips = (
        (fallbackClipsRes.error ? [] : fallbackClipsRes.data) ?? []
      ) as Array<Record<string, unknown>>;
      initialWaveFeed = rawClips.map((row) => {
        const c = normalizeClip(row);
        const bz = Number(c.buzz_count ?? 0);
        const wn: WaveNumber = bz >= 30 ? 4 : bz >= 15 ? 3 : bz >= 5 ? 2 : 1;
        return {
          ...c,
          wave_number: wn,
          is_supported_by_me: false,
          is_own_clip: c.creator_uid === user.id,
        };
      });
    }

    initialTotalBuzzes = totalBuzzRes.error ? 0 : (totalBuzzRes.count ?? 0);

    // University standing (safe null if RPC or columns not migrated yet)
    const rawUniRanks = (
      uniRankRes.error ? [] : (uniRankRes.data ?? [])
    ) as Array<Record<string, unknown>>;
    const myUniRow = rawUniRanks.find((row) => Boolean(row.is_my_university));
    initialUniversityStanding = myUniRow
      ? {
          rank: Number(myUniRow.rank ?? 0),
          university: String(myUniRow.university ?? ""),
          weekly_buzz_more: Number(
            myUniRow.weekly_buzz_more ?? myUniRow.total_honey ?? 0,
          ),
          total_universities: rawUniRanks.length,
        }
      : null;

    // Recent Kudos: try extended columns gracefully, fallback to base columns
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
      rawKudos = (kudosRes.error ? [] : (kudosRes.data ?? [])) as RawSupportWithClip[];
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
    // Graceful fallback: render Hub with safe defaults instead of throwing 500
  }

  return (
    <BuzzHubLoader
      initialQueue={initialQueue}
      initialSpotlight={initialSpotlight}
      initialWaveFeed={initialWaveFeed}
      initialRecentKudos={initialRecentKudos}
      initialTotalBuzzes={initialTotalBuzzes}
      initialUniversityStanding={initialUniversityStanding}
      weekId={weekId}
    />
  );
}
