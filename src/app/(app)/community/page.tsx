import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isAuthorizedAdmin } from "@/lib/supabase/admin";
import { getThreeTierLeaderboards } from "@/lib/leaderboards";
import { sanitizeSocialLinks } from "@/lib/social";
import { extractGsaUserMeta } from "@/lib/gsa-meta";
import { CommunityLoader } from "@/components/community/CommunityLoader";
import type { DirectoryMember } from "@/types/buzz";

export const dynamic = "force-dynamic";

export default async function CommunityPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/");
  }

  const [leaderboards, myProfileRes] = await Promise.all([
    getThreeTierLeaderboards(supabase),
    supabase
      .from("users")
      .select("gsa_id")
      .eq("uid", user.id)
      .maybeSingle(),
  ]);

  const isOwnerAdmin = isAuthorizedAdmin({
    userGsaId: myProfileRes.data?.gsa_id ?? null,
    userEmail: user.email ?? null,
  });

  let rawDirectory: Array<Record<string, unknown>> = [];
  try {
    const directoryRes = await supabase.rpc("get_ambassador_directory_v2");
    if (!directoryRes.error && Array.isArray(directoryRes.data)) {
      rawDirectory = directoryRes.data as Array<Record<string, unknown>>;
    } else {
      const usersRes = await supabase
        .from("users")
        .select("*")
        .not("gsa_id", "is", null)
        .order("created_at", { ascending: false })
        .limit(200);
      rawDirectory = (
        usersRes.error ? [] : (usersRes.data ?? [])
      ) as Array<Record<string, unknown>>;
    }
  } catch {
    rawDirectory = [];
  }

  const seatByUid = new Map<string, number>();
  [...rawDirectory]
    .filter((r) => Boolean(r.uid))
    .sort((a, b) => {
      const aTime = Date.parse(String(a.created_at ?? "")) || Number.MAX_SAFE_INTEGER;
      const bTime = Date.parse(String(b.created_at ?? "")) || Number.MAX_SAFE_INTEGER;
      return aTime - bTime;
    })
    .slice(0, 100)
    .forEach((r, idx) => {
      const uid = String(r.uid ?? "");
      if (uid) seatByUid.set(uid, idx + 1);
    });

  const directory: DirectoryMember[] = rawDirectory.map((row) => {
    const uid = String(row.uid ?? "");
    const legacyHandle =
      typeof row.social_handle === "string" ? row.social_handle : null;
    const meta = extractGsaUserMeta(row.social_links);
    return {
      uid,
      gsa_id: String(row.gsa_id ?? ""),
      nickname: String(row.nickname ?? ""),
      university: String(row.university ?? ""),
      social_handle: legacyHandle,
      social_links: sanitizeSocialLinks(row.social_links, legacyHandle),
      avatar_url: typeof row.avatar_url === "string" ? row.avatar_url : null,
      avatar_frame: meta.equippedFrame ?? "none",
      founding_seat_number: seatByUid.get(uid) ?? null,
      pinned_badge_ids: meta.pinnedBadgeIds ?? [],
      streak_count: meta.streakCount ?? 0,
      total_supports_all_time: Number(row.total_supports_all_time ?? 0),
    };
  });

  return (
    <CommunityLoader
      leaderboards={leaderboards}
      directory={directory}
      weekId={leaderboards.weekId}
      isOwnerAdmin={isOwnerAdmin}
    />
  );
}
