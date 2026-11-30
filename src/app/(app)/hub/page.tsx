import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getBangkokWeekId } from "@/lib/buzz";
import { BuzzHubLoader } from "@/components/hub/BuzzHubLoader";
import type { ClipItem, PlatformType, SupportKudosItem } from "@/types/buzz";

export const dynamic = "force-dynamic";

interface RawSupportWithClip {
  support_id: string;
  clip_id: string;
  supporter_uid: string;
  supporter_name: string;
  supporter_gsa_id: string;
  creator_uid: string;
  week_id: string;
  kudos_message: string;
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

  const [queueRes, kudosRes] = await Promise.all([
    supabase.rpc("get_buzz_queue", {
      p_exclude_ids: [],
      p_soft_cap: 5,
      p_limit: 3,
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
  ]);

  const initialQueue = (queueRes.data ?? []) as ClipItem[];
  const rawKudos = (kudosRes.data ?? []) as RawSupportWithClip[];

  const initialRecentKudos: SupportKudosItem[] = rawKudos.map((row) => {
    const joinedClip = Array.isArray(row.clips) ? row.clips[0] : row.clips;
    return {
      support_id: row.support_id,
      clip_id: row.clip_id,
      supporter_uid: row.supporter_uid,
      supporter_name: row.supporter_name,
      supporter_gsa_id: row.supporter_gsa_id,
      creator_uid: row.creator_uid,
      week_id: row.week_id,
      kudos_message: row.kudos_message,
      created_at: row.created_at,
      mission_number: joinedClip?.mission_number as 1 | 2 | 3 | undefined,
      platform: joinedClip?.platform as PlatformType | undefined,
      video_url: joinedClip?.video_url,
    };
  });

  return (
    <BuzzHubLoader
      initialQueue={initialQueue}
      initialRecentKudos={initialRecentKudos}
      weekId={weekId}
    />
  );
}
