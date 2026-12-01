import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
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

  let totalBuzzes = 0;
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
    const [statsRes, snapshot] = await Promise.all([
      supabase.from("weekly_stats").select("total_buzzes"),
      computeUnifiedScoringSnapshot(supabase, user.id),
    ]);

    const weeklySum = ((statsRes.error ? [] : statsRes.data) ?? []).reduce(
      (sum, row) => sum + Number((row as { total_buzzes?: number }).total_buzzes ?? 0),
      0,
    );
    const snapshotSum = Object.values(snapshot.userSupportCountByUid).reduce(
      (sum, n) => sum + (Number(n) || 0),
      0,
    );
    totalBuzzes = Math.max(weeklySum, snapshotSum);

    topWaterers = snapshot.topBosses
      .filter((b) => b.weekly_support_count > 0)
      .sort((a, b) => b.weekly_support_count - a.weekly_support_count)
      .slice(0, 8)
      .map((b) => ({
        uid: b.uid,
        nickname: b.nickname,
        university: b.university,
        avatar_url: b.avatar_url ?? null,
        avatar_frame: b.avatar_frame ?? "none",
        buzzCount: b.weekly_support_count,
      }));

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
      initialTotalBuzzes={totalBuzzes}
      topWaterers={topWaterers}
      topUniversities={topUniversities}
    />
  );
}
