import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getBangkokWeekId } from "@/lib/buzz";
import { InboxLoader } from "@/components/inbox/InboxLoader";
import type {
  HoneyRewardType,
  PlatformType,
  SupportKudosItem,
  SupportSource,
} from "@/types/buzz";

export const dynamic = "force-dynamic";

interface RawSupportRow {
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
  rewarded_at?: string | null;
  created_at: string;
  clips:
    | {
        mission_number: number;
        platform: string;
        video_url: string;
        help_prompt?: string | null;
        best_feedback_remaining?: number | null;
        helpful_tip_remaining?: number | null;
      }
    | Array<{
        mission_number: number;
        platform: string;
        video_url: string;
        help_prompt?: string | null;
        best_feedback_remaining?: number | null;
        helpful_tip_remaining?: number | null;
      }>
    | null;
}

export default async function InboxPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/");
  }

  const currentWeekId = getBangkokWeekId();

  let rawRows: RawSupportRow[] = [];
  try {
    const extendedRes = await supabase
      .from("supports")
      .select(
        "support_id, clip_id, supporter_uid, supporter_name, supporter_gsa_id, supporter_university, creator_uid, week_id, kudos_message, source, watch_duration_sec, reward_type, honey_awarded, is_flagged_fake, rewarded_at, created_at, clips:clip_id(mission_number, platform, video_url, help_prompt, best_feedback_remaining, helpful_tip_remaining)",
      )
      .eq("creator_uid", user.id)
      .order("created_at", { ascending: false })
      .limit(60);

    if (extendedRes.error) {
      const legacyRes = await supabase
        .from("supports")
        .select(
          "support_id, clip_id, supporter_uid, supporter_name, supporter_gsa_id, creator_uid, week_id, kudos_message, created_at, clips:clip_id(mission_number, platform, video_url)",
        )
        .eq("creator_uid", user.id)
        .order("created_at", { ascending: false })
        .limit(60);
      rawRows = (legacyRes.error ? [] : (legacyRes.data ?? [])) as RawSupportRow[];
    } else {
      rawRows = (extendedRes.data ?? []) as RawSupportRow[];
    }
  } catch {
    rawRows = [];
  }

  const avatarByUid = new Map<string, string | null>();
  try {
    const supporterUids = Array.from(
      new Set(rawRows.map((r) => r.supporter_uid).filter(Boolean)),
    );
    if (supporterUids.length > 0) {
      const usersRes = await supabase
        .from("users")
        .select("uid, avatar_url")
        .in("uid", supporterUids);
      if (!usersRes.error && Array.isArray(usersRes.data)) {
        for (const u of usersRes.data as Array<{
          uid?: string;
          avatar_url?: string | null;
        }>) {
          if (u.uid) {
            avatarByUid.set(
              u.uid,
              typeof u.avatar_url === "string" ? u.avatar_url : null,
            );
          }
        }
      }
    }
  } catch {
    // Graceful fallback to initials
  }

  const kudosItems: SupportKudosItem[] = rawRows.map((row) => {
    const joinedClip = Array.isArray(row.clips) ? row.clips[0] : row.clips;
    return {
      support_id: row.support_id,
      clip_id: row.clip_id,
      supporter_uid: row.supporter_uid,
      supporter_name: row.supporter_name,
      supporter_gsa_id: row.supporter_gsa_id,
      supporter_university: row.supporter_university ?? null,
      supporter_avatar_url: avatarByUid.get(row.supporter_uid) ?? null,
      creator_uid: row.creator_uid,
      week_id: row.week_id,
      kudos_message: row.kudos_message,
      source: (row.source === "DIRECTORY" ? "DIRECTORY" : "QUEUE") as SupportSource,
      watch_duration_sec: row.watch_duration_sec ?? 25,
      reward_type: (row.reward_type ?? "NONE") as HoneyRewardType,
      honey_awarded: row.honey_awarded ?? 0,
      is_flagged_fake: Boolean(row.is_flagged_fake),
      rewarded_at: row.rewarded_at ?? null,
      created_at: row.created_at,
      mission_number: joinedClip?.mission_number as 1 | 2 | 3 | undefined,
      platform: joinedClip?.platform as PlatformType | undefined,
      video_url: joinedClip?.video_url,
      help_prompt: joinedClip?.help_prompt ?? "",
      best_feedback_remaining: joinedClip?.best_feedback_remaining ?? 1,
      helpful_tip_remaining: joinedClip?.helpful_tip_remaining ?? 2,
    };
  });

  return (
    <InboxLoader kudosItems={kudosItems} currentWeekId={currentWeekId} />
  );
}
