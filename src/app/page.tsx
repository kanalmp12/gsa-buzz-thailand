import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getBangkokWeekCountdown } from "@/lib/buzz";
import { extractGsaUserMeta } from "@/lib/gsa-meta";
import { fetchAllPublicUsers } from "@/lib/public-users";
import { LandingLoader } from "@/components/landing/LandingLoader";
import type {
  LandingActiveAvatar,
  LandingStats,
  LandingUniversityRollCallItem,
} from "@/types/buzz";

export const dynamic = "force-dynamic";

export default async function LandingPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; profile?: string }>;
}) {
  const resolvedSearchParams = await searchParams;
  const profileParam = resolvedSearchParams?.profile?.trim();
  if (profileParam) {
    redirect(`/u/${encodeURIComponent(profileParam)}`);
  }

  const weekCountdown = getBangkokWeekCountdown();
  let isSignedIn = false;
  let rpcStats: LandingStats | null = null;
  let rows: Array<Record<string, unknown>> = [];

  const hasSupabaseEnv = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() &&
      (
        process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
      )?.trim(),
  );

  if (hasSupabaseEnv) {
    try {
      const supabase = await createClient();
      const { data: claimsData } = await supabase.auth.getClaims();
      if (claimsData?.claims) {
        isSignedIn = true;
      } else {
        const [rpcRes, pubUsers] = await Promise.all([
          supabase.rpc("get_landing_stats").single<LandingStats>(),
          fetchAllPublicUsers(supabase).catch(() => ({
            rows: [],
            avatarByUid: {},
          })),
        ]);
        rpcStats = rpcRes.data ?? null;
        rows = pubUsers.rows;
      }
    } catch {
      // Render landing gracefully if Supabase is unreachable or unconfigured
    }
  }

  if (isSignedIn) {
    redirect("/hub");
  }

  // Build non-sensitive public social proof (active member avatars + university roll call)
  const activeAvatars: LandingActiveAvatar[] = [...rows]
    .filter((r) => typeof r.uid === "string" && r.uid.trim().length > 0)
    .sort((a, b) => {
      const aHasPic =
        typeof a.avatar_url === "string" && a.avatar_url.trim().length > 0
          ? 1
          : 0;
      const bHasPic =
        typeof b.avatar_url === "string" && b.avatar_url.trim().length > 0
          ? 1
          : 0;
      if (aHasPic !== bHasPic) return bHasPic - aHasPic;
      return (
        Number(b.total_supports_all_time ?? 0) -
        Number(a.total_supports_all_time ?? 0)
      );
    })
    .slice(0, 24)
    .map((r) => ({
      uid: String(r.uid),
      nickname: String(r.nickname ?? "Ambassador"),
      avatar_url:
        typeof r.avatar_url === "string" && r.avatar_url.trim().length > 0
          ? r.avatar_url.trim()
          : null,
      avatar_frame: extractGsaUserMeta(r.social_links).equippedFrame ?? "none",
    }));

  const uniCountMap = new Map<string, number>();
  for (const r of rows) {
    const uni = typeof r.university === "string" ? r.university.trim() : "";
    if (!uni) continue;
    uniCountMap.set(uni, (uniCountMap.get(uni) ?? 0) + 1);
  }
  const universityRollCall: LandingUniversityRollCallItem[] = Array.from(
    uniCountMap.entries(),
  )
    .map(([university, member_count]) => ({ university, member_count }))
    .sort((a, b) => b.member_count - a.member_count)
    .slice(0, 10);

  const stats: LandingStats = {
    week_id: rpcStats?.week_id ?? weekCountdown.weekId,
    total_buzzes: rpcStats?.total_buzzes ?? 0,
    total_clips: rpcStats?.total_clips ?? 0,
    ambassador_count: Math.max(rpcStats?.ambassador_count ?? 0, rows.length),
    active_avatars: activeAvatars,
    university_roll_call: universityRollCall,
  };

  return (
    <LandingLoader
      stats={stats}
      weekCountdown={weekCountdown}
      authError={resolvedSearchParams?.error}
    />
  );
}
