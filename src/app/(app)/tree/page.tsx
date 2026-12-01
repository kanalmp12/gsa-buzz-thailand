import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { extractGsaUserMeta } from "@/lib/gsa-meta";
import { fetchAllPublicUsers } from "@/lib/public-users";
import { computeUnifiedScoringSnapshot } from "@/lib/scoring";
import { BuzzTreePageClient } from "@/components/tree/BuzzTreePageClient";

export const dynamic = "force-dynamic";

export default async function BuzzTreePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/");
  }

  let totalTreePower = 0;
  let initialMyPoured = 0;
  let topWaterers: Array<{
    uid: string;
    nickname: string;
    university: string;
    avatar_url: string | null;
    avatar_frame?: string | null;
    buzzCount: number;
  }> = [];
  let topUniversities: Array<{
    rank: number;
    university: string;
    points: number;
    contributors: number;
  }> = [];

  try {
    const [statsRes, snapshot, pubUsers] = await Promise.all([
      supabase.from("weekly_stats").select("total_buzzes"),
      computeUnifiedScoringSnapshot(supabase, user.id),
      fetchAllPublicUsers(supabase).catch(() => ({ rows: [], avatarByUid: {} })),
    ]);

    const weeklySum = ((statsRes.error ? [] : statsRes.data) ?? []).reduce(
      (sum, row) => sum + Number((row as { total_buzzes?: number }).total_buzzes ?? 0),
      0,
    );
    const snapshotSum = Object.values(snapshot.userSupportCountByUid).reduce(
      (sum, n) => sum + (Number(n) || 0),
      0,
    );
    const baselineBuzzes = Math.max(weeklySum, snapshotSum);

    // Sum real poured fertilizer across all GSA members via zero-migration _gsa_meta
    const pouredByUid = new Map<string, number>();
    let totalPouredAll = 0;
    for (const r of pubUsers.rows) {
      const uid = String(r.uid ?? "");
      if (!uid) continue;
      const poured = extractGsaUserMeta(r.social_links).treeFertilizerPoured ?? 0;
      if (poured > 0) {
        pouredByUid.set(uid, poured);
        totalPouredAll += poured;
      }
      if (uid === user.id) {
        initialMyPoured = poured;
      }
    }

    totalTreePower = Math.max(baselineBuzzes, totalPouredAll);

    // Merge poured fertilizer + buzz count for the "นักใส่ปุ๋ยประจำรุ่น" leaderboard
    topWaterers = snapshot.topBosses
      .map((b) => ({
        uid: b.uid,
        nickname: b.nickname,
        university: b.university,
        avatar_url: b.avatar_url ?? null,
        avatar_frame: b.avatar_frame ?? "none",
        buzzCount: Math.max(pouredByUid.get(b.uid) ?? 0, b.weekly_support_count),
      }))
      .filter((b) => b.buzzCount > 0)
      .sort((a, b) => b.buzzCount - a.buzzCount)
      .slice(0, 10);

    topUniversities = snapshot.topUniversities.slice(0, 5).map((u) => ({
      rank: u.rank,
      university: u.university,
      points: u.weekly_buzz_more,
      contributors: u.contributor_count,
    }));
  } catch {
    // Safe fallback
  }

  return (
    <BuzzTreePageClient
      initialTotalBuzzes={totalTreePower}
      initialMyPoured={initialMyPoured}
      topWaterers={topWaterers}
      topUniversities={topUniversities}
    />
  );
}
