import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getBangkokWeekId } from "@/lib/buzz";
import { BuzzHubLoader } from "@/components/hub/BuzzHubLoader";
import type {
  ClipItem,
  HoneyRewardType,
  PlatformType,
  SpotlightClipItem,
  SupportKudosItem,
  SupportSource,
  WaveClipItem,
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

export default async function HubPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/");
  }

  const weekId = getBangkokWeekId();

  const [waterfallRes, spotlightRes, waveFeedRes, kudosRes, totalBuzzRes] =
    await Promise.all([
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
    ]);

  let initialQueue = (waterfallRes.data ?? []) as ClipItem[];
  if (waterfallRes.error) {
    const legacyQueueRes = await supabase.rpc("get_buzz_queue", {
      p_exclude_ids: [],
      p_soft_cap: 5,
      p_limit: 3,
    });
    initialQueue = (legacyQueueRes.data ?? []) as ClipItem[];
  }

  // Try fetching extended ecosystem columns for recent kudos gracefully
  const kudosExtendedRes = await supabase
    .from("supports")
    .select(
      "support_id, clip_id, supporter_uid, supporter_name, supporter_gsa_id, supporter_university, creator_uid, week_id, kudos_message, source, watch_duration_sec, reward_type, honey_awarded, is_flagged_fake, created_at, clips:clip_id(mission_number, platform, video_url)",
    )
    .eq("creator_uid", user.id)
    .eq("week_id", weekId)
    .order("created_at", { ascending: false })
    .limit(4);

  const spotlightList = (spotlightRes.data ?? []) as SpotlightClipItem[];
  const initialSpotlight = spotlightList[0] ?? null;
  const initialWaveFeed = (waveFeedRes.data ?? []) as WaveClipItem[];
  const initialTotalBuzzes = totalBuzzRes.count ?? 0;

  const rawKudos = (
    kudosExtendedRes.error ? (kudosRes.data ?? []) : (kudosExtendedRes.data ?? [])
  ) as RawSupportWithClip[];

  const initialRecentKudos: SupportKudosItem[] = rawKudos.map((row) => {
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
      source: (row.source === "DIRECTORY" ? "DIRECTORY" : "QUEUE") as SupportSource,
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

  return (
    <BuzzHubLoader
      initialQueue={initialQueue}
      initialSpotlight={initialSpotlight}
      initialWaveFeed={initialWaveFeed}
      initialRecentKudos={initialRecentKudos}
      initialTotalBuzzes={initialTotalBuzzes}
      weekId={weekId}
    />
  );
}
