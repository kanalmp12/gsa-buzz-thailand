import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getBangkokWeekId } from "@/lib/buzz";
import { sanitizeSocialLinks } from "@/lib/social";
import { CommunityLoader } from "@/components/community/CommunityLoader";
import type { DirectoryMember, LeaderboardEntry } from "@/types/buzz";

export const dynamic = "force-dynamic";

export default async function CommunityPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/");
  }

  const weekId = getBangkokWeekId();

  const [leaderboardRes, directoryRes] = await Promise.all([
    supabase.rpc("get_weekly_leaderboard_v2"),
    supabase.rpc("get_ambassador_directory_v2"),
  ]);

  const rawLeaderboard = (leaderboardRes.data ?? []) as Array<
    Record<string, unknown>
  >;
  const rawDirectory = (directoryRes.data ?? []) as Array<
    Record<string, unknown>
  >;

  const leaderboard: LeaderboardEntry[] = rawLeaderboard.map((row) => {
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
      weekly_support_count: Number(row.weekly_support_count ?? 0),
      is_self: Boolean(row.is_self),
    };
  });

  const directory: DirectoryMember[] = rawDirectory.map((row) => {
    const legacyHandle =
      typeof row.social_handle === "string" ? row.social_handle : null;
    return {
      uid: String(row.uid ?? ""),
      gsa_id: String(row.gsa_id ?? ""),
      nickname: String(row.nickname ?? ""),
      university: String(row.university ?? ""),
      social_handle: legacyHandle,
      social_links: sanitizeSocialLinks(row.social_links, legacyHandle),
      avatar_url: typeof row.avatar_url === "string" ? row.avatar_url : null,
      total_supports_all_time: Number(row.total_supports_all_time ?? 0),
    };
  });

  return (
    <CommunityLoader
      leaderboard={leaderboard}
      directory={directory}
      weekId={weekId}
    />
  );
}
