import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  BACKLOG_WEEKLY_LIMIT,
  CURRENT_CAMPAIGN_WEEK,
  DAILY_BUZZ_CAP,
  computeBacklogTicketSummary,
  getBangkokDateString,
  getBangkokWeekId,
} from "@/lib/buzz";
import { sanitizeSocialLinks } from "@/lib/social";
import { AppShellLoader } from "@/components/shell/AppShellLoader";
import type { ClipItem, UserProfile, WalletSummary } from "@/types/buzz";

export const dynamic = "force-dynamic";

export default async function AuthenticatedAppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/");
  }

  const weekId = getBangkokWeekId();
  const bangkokDate = getBangkokDateString();

  const avatarUrl =
    typeof user.user_metadata?.avatar_url === "string"
      ? user.user_metadata.avatar_url
      : typeof user.user_metadata?.picture === "string"
        ? user.user_metadata.picture
        : null;

  let profile: Record<string, unknown> | null = null;
  try {
    const profileRes = await supabase
      .from("users")
      .select("*")
      .eq("uid", user.id)
      .maybeSingle();
    profile = (profileRes.data as Record<string, unknown> | null) ?? null;

    if (!profile) {
      const insertedRes = await supabase
        .from("users")
        .insert({
          uid: user.id,
          email: user.email ?? "",
          avatar_url: avatarUrl,
        })
        .select("*")
        .single();
      profile = (insertedRes.data as Record<string, unknown> | null) ?? null;
    }
  } catch {
    profile = null;
  }

  const rawProfile = profile as Partial<UserProfile> | null;
  const safeProfile: UserProfile = {
    uid: rawProfile?.uid ?? user.id,
    email: rawProfile?.email ?? user.email ?? "",
    gsa_id: rawProfile?.gsa_id ?? null,
    nickname: rawProfile?.nickname ?? null,
    university: rawProfile?.university ?? null,
    social_handle: rawProfile?.social_handle ?? null,
    social_links: sanitizeSocialLinks(
      rawProfile?.social_links,
      rawProfile?.social_handle,
    ),
    avatar_url: rawProfile?.avatar_url ?? avatarUrl,
    total_supports_all_time: rawProfile?.total_supports_all_time ?? 0,
    daily_buzz_count: rawProfile?.daily_buzz_count ?? 0,
    last_buzz_date: rawProfile?.last_buzz_date ?? bangkokDate,
    weekly_buzz_earned: rawProfile?.weekly_buzz_earned ?? 0,
    weekly_honey_earned: rawProfile?.weekly_honey_earned ?? 0,
    honey_spendable: rawProfile?.honey_spendable ?? 0,
    weekly_buzz_more: rawProfile?.weekly_buzz_more ?? 0,
    season_buzz_more: rawProfile?.season_buzz_more ?? 0,
    created_at: rawProfile?.created_at ?? new Date().toISOString(),
    updated_at: rawProfile?.updated_at ?? new Date().toISOString(),
  };

  let myClips: ClipItem[] = [];
  let fallbackWeeklyBuzz = 0;
  let initialKudosCount = 0;
  let rawWalletRow: Partial<WalletSummary> | null = null;

  try {
    const [myClipsRes, weeklySupportRes, kudosCountRes, walletRes] =
      await Promise.all([
        supabase
          .from("clips")
          .select("*")
          .eq("creator_uid", user.id)
          .order("created_at", { ascending: false }),
        supabase
          .from("supports")
          .select("support_id", { count: "exact", head: true })
          .eq("supporter_uid", user.id)
          .eq("week_id", weekId),
        supabase
          .from("supports")
          .select("support_id", { count: "exact", head: true })
          .eq("creator_uid", user.id)
          .eq("week_id", weekId),
        supabase.rpc("get_my_wallet"),
      ]);

    myClips = ((myClipsRes.error ? [] : myClipsRes.data) ?? []) as ClipItem[];
    fallbackWeeklyBuzz = weeklySupportRes.error ? 0 : (weeklySupportRes.count ?? 0);
    initialKudosCount = kudosCountRes.error ? 0 : (kudosCountRes.count ?? 0);
    rawWalletRow = walletRes.error
      ? null
      : Array.isArray(walletRes.data)
        ? ((walletRes.data[0] as Partial<WalletSummary> | undefined) ?? null)
        : ((walletRes.data as Partial<WalletSummary> | null) ?? null);
  } catch {
    myClips = [];
    fallbackWeeklyBuzz = 0;
    initialKudosCount = 0;
    rawWalletRow = null;
  }

  const campaignWeek = Number(
    rawWalletRow?.current_campaign_week ?? CURRENT_CAMPAIGN_WEEK,
  );
  const fallbackBacklogCount = myClips.filter(
    (c) =>
      c.week_id === weekId &&
      typeof c.mission_week === "number" &&
      c.mission_week < campaignWeek,
  ).length;

  const resolvedWeeklyBuzz = Number(
    rawWalletRow?.weekly_buzz_earned ?? fallbackWeeklyBuzz,
  );
  const resolvedBacklogSubmitted = Number(
    rawWalletRow?.backlog_submitted_this_week ?? fallbackBacklogCount,
  );
  const backlogTickets = computeBacklogTicketSummary(
    resolvedWeeklyBuzz,
    resolvedBacklogSubmitted,
  );

  const initialWallet: WalletSummary = {
    week_id: rawWalletRow?.week_id ?? weekId,
    bangkok_date: rawWalletRow?.bangkok_date ?? bangkokDate,
    current_campaign_week: campaignWeek,
    daily_buzz_count: Number(
      rawWalletRow?.daily_buzz_count ??
        (safeProfile.last_buzz_date === bangkokDate
          ? (safeProfile.daily_buzz_count ?? 0)
          : 0),
    ),
    daily_buzz_limit: Number(rawWalletRow?.daily_buzz_limit ?? DAILY_BUZZ_CAP),
    weekly_buzz_earned: resolvedWeeklyBuzz,
    weekly_honey_earned: Number(
      rawWalletRow?.weekly_honey_earned ?? safeProfile.weekly_honey_earned ?? 0,
    ),
    honey_spendable: Number(
      rawWalletRow?.honey_spendable ?? safeProfile.honey_spendable ?? 0,
    ),
    same_uni_honey_this_week: Number(
      rawWalletRow?.same_uni_honey_this_week ?? 0,
    ),
    weekly_buzz_more: Number(
      rawWalletRow?.weekly_buzz_more ?? safeProfile.weekly_buzz_more ?? 0,
    ),
    season_buzz_more: Number(
      rawWalletRow?.season_buzz_more ?? safeProfile.season_buzz_more ?? 0,
    ),
    backlog_submitted_this_week: resolvedBacklogSubmitted,
    backlog_limit: Number(rawWalletRow?.backlog_limit ?? BACKLOG_WEEKLY_LIMIT),
    backlog_unlocked_tickets: backlogTickets.unlockedCount,
    backlog_unlocked: backlogTickets.remainingUnlockedCount > 0,
  };

  return (
    <AppShellLoader
      initialProfile={safeProfile}
      initialMyClips={myClips}
      initialWeeklySupportCount={initialWallet.weekly_buzz_earned}
      initialWallet={initialWallet}
      initialKudosCount={initialKudosCount}
      weekId={weekId}
    >
      {children}
    </AppShellLoader>
  );
}
