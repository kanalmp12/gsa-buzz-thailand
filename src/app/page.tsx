import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getBangkokWeekCountdown } from "@/lib/buzz";
import { LandingLoader } from "@/components/landing/LandingLoader";
import type { LandingStats } from "@/types/buzz";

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

  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();

  if (claimsData?.claims) {
    redirect("/hub");
  }

  const weekCountdown = getBangkokWeekCountdown();

  const { data: rpcStats } = await supabase
    .rpc("get_landing_stats")
    .single<LandingStats>();

  const stats: LandingStats = rpcStats ?? {
    week_id: weekCountdown.weekId,
    total_buzzes: 0,
    total_clips: 0,
    ambassador_count: 0,
  };

  return (
    <LandingLoader
      stats={stats}
      weekCountdown={weekCountdown}
      authError={resolvedSearchParams?.error}
    />
  );
}
