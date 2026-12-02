import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getBangkokWeekId } from "@/lib/buzz";
import { fetchAllPublicUsers } from "@/lib/public-users";
import { extractGsaUserMeta } from "@/lib/gsa-meta";
import { InboxLoader } from "@/components/inbox/InboxLoader";
import type {
  HoneyRewardType,
  PlatformType,
  ReceivedCheerItem,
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
  creator_read_at?: string | null;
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
        "support_id, clip_id, supporter_uid, supporter_name, supporter_gsa_id, supporter_university, creator_uid, week_id, kudos_message, source, watch_duration_sec, reward_type, honey_awarded, is_flagged_fake, rewarded_at, creator_read_at, created_at, clips:clip_id(mission_number, platform, video_url, help_prompt, best_feedback_remaining, helpful_tip_remaining)",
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

  let avatarByUid: Record<string, string | null> = {};
  let frameByUid: Record<string, string> = {};
  let publicUserRows: Array<Record<string, unknown>> = [];
  try {
    const publicUsers = await fetchAllPublicUsers(supabase);
    avatarByUid = publicUsers.avatarByUid;
    frameByUid = publicUsers.frameByUid;
    publicUserRows = publicUsers.rows;
  } catch {
    // Graceful fallback to initials
  }

  const receivedCheers: ReceivedCheerItem[] = [];
  for (const row of publicUserRows) {
    const senderUid = String(row.uid ?? "");
    if (!senderUid || senderUid === user.id) continue;
    const senderMeta = extractGsaUserMeta(row.social_links);
    for (const day of senderMeta.cheersSent ?? []) {
      if (!day.uids.includes(user.id)) continue;
      receivedCheers.push({
        id: `cheer-${senderUid}-${day.date}`,
        sender_uid: senderUid,
        sender_name: String(row.nickname ?? "GSA Friend"),
        sender_gsa_id: String(row.gsa_id ?? ""),
        sender_university: String(row.university ?? ""),
        sender_avatar_url: typeof row.avatar_url === "string" ? row.avatar_url : null,
        sender_frame: senderMeta.equippedFrame ?? frameByUid[senderUid] ?? "none",
        bangkok_date: day.date,
        points_awarded: 3,
      });
    }
  }
  receivedCheers.sort((a, b) => b.bangkok_date.localeCompare(a.bangkok_date));

  const kudosItems: SupportKudosItem[] = rawRows.map((row) => {
    const joinedClip = Array.isArray(row.clips) ? row.clips[0] : row.clips;
    return {
      support_id: row.support_id,
      creator_read_at: row.creator_read_at ?? null,
      clip_id: row.clip_id,
      supporter_uid: row.supporter_uid,
      supporter_name: row.supporter_name,
      supporter_gsa_id: row.supporter_gsa_id,
      supporter_university: row.supporter_university ?? null,
      supporter_avatar_url: avatarByUid[row.supporter_uid] ?? null,
      supporter_frame: frameByUid[row.supporter_uid] ?? "none",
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
    <InboxLoader
      kudosItems={kudosItems}
      currentWeekId={currentWeekId}
      receivedCheers={receivedCheers.slice(0, 30)}
    />
  );
}
