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
import { extractGsaUserMeta } from "@/lib/gsa-meta";
import { FOUNDING_MEMBER_LIMIT } from "@/lib/avatar-frames";
import { evaluateUserAchievements } from "@/lib/achievements";
import { fetchAllPublicUsers } from "@/lib/public-users";
import { computeUnifiedScoringSnapshot } from "@/lib/scoring";
import { syncOwnSupportStatsToPublicMeta } from "@/lib/sync-self-stats";
import { createAdminClient } from "@/lib/supabase/admin";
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

  const admin = createAdminClient();
  await syncOwnSupportStatsToPublicMeta(supabase, user.id);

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
    } else if (avatarUrl && profile.avatar_url !== avatarUrl) {
      // Keep Google profile picture synced in DB for One Tap & OAuth logins
      const { data: updated } = await supabase
        .from("users")
        .update({
          avatar_url: avatarUrl,
          updated_at: new Date().toISOString(),
        })
        .eq("uid", user.id)
        .select("*")
        .maybeSingle();
      if (updated) {
        profile = updated as Record<string, unknown>;
      } else {
        profile = { ...profile, avatar_url: avatarUrl };
      }
    }
  } catch {
    profile = null;
  }

  let myClips: ClipItem[] = [];
  let fallbackWeeklyBuzz = 0;
  let initialKudosCount = 0;
  let rawWalletRow: Partial<WalletSummary> | null = null;
  let unifiedSnapshot: Awaited<
    ReturnType<typeof computeUnifiedScoringSnapshot>
  > | null = null;
  let publicUserRows: Array<Record<string, unknown>> = [];
  let feedbackSubmittedCount = 0;
  let retroRescuedCount = 0;
  let dethronedKingCount = 0;
  let gachaBadgeIds: string[] = [];
  let verifiedStreakCount: number | null = null;
  const privateAchievementMetrics = admin
    ? Promise.all([
        admin
          .from("reward_events")
          .select("id", { count: "exact", head: true })
          .eq("uid", user.id)
          .like("id", "dethrone:%"),
        admin
          .from("reward_accounts")
          .select("streak_count, gacha_badges")
          .eq("uid", user.id)
          .maybeSingle(),
      ])
    : null;

  try {
    const [
      myClipsRes,
      weeklySupportRes,
      kudosCountRes,
      walletRes,
      snap,
      pubUsers,
      feedbackRes,
      retroSupportsRes,
      privateMetrics,
    ] =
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
          .eq("week_id", weekId)
          .eq("is_flagged_fake", false),
        supabase
          .from("supports")
          .select("support_id", { count: "exact", head: true })
          .eq("creator_uid", user.id)
          .eq("week_id", weekId)
          .is("creator_read_at", null),
        supabase.rpc("get_my_wallet"),
        computeUnifiedScoringSnapshot(supabase, user.id),
        fetchAllPublicUsers(supabase),
        supabase
          .from("system_feedback")
          .select("feedback_id", { count: "exact", head: true })
          .eq("user_uid", user.id),
        supabase
          .from("supports")
          .select("support_id", { count: "exact", head: true })
          .eq("supporter_uid", user.id)
          .eq("is_retro_support", true)
          .eq("is_flagged_fake", false),
        privateAchievementMetrics ?? Promise.resolve(null),
      ]);

    myClips = ((myClipsRes.error ? [] : myClipsRes.data) ?? []) as ClipItem[];
    fallbackWeeklyBuzz = weeklySupportRes.error ? 0 : (weeklySupportRes.count ?? 0);
    initialKudosCount = kudosCountRes.error ? 0 : (kudosCountRes.count ?? 0);
    rawWalletRow = walletRes.error
      ? null
      : Array.isArray(walletRes.data)
        ? ((walletRes.data[0] as Partial<WalletSummary> | undefined) ?? null)
        : ((walletRes.data as Partial<WalletSummary> | null) ?? null);
    unifiedSnapshot = snap;
    publicUserRows = pubUsers.rows;
    feedbackSubmittedCount = feedbackRes.error ? 0 : (feedbackRes.count ?? 0);
    retroRescuedCount = retroSupportsRes.error ? 0 : (retroSupportsRes.count ?? 0);
    if (privateMetrics) {
      const [dethronesRes, accountRes] = privateMetrics;
      dethronedKingCount = dethronesRes.error ? 0 : (dethronesRes.count ?? 0);
      if (!accountRes.error && accountRes.data) {
        verifiedStreakCount = Number(accountRes.data.streak_count ?? 0);
        gachaBadgeIds = (accountRes.data.gacha_badges ?? []) as string[];
      }
    }
  } catch {
    myClips = [];
    fallbackWeeklyBuzz = 0;
    initialKudosCount = 0;
    rawWalletRow = null;
    publicUserRows = [];
  }

  const unifiedUserPts = unifiedSnapshot?.userPointsByUid[user.id] ?? 0;
  const unifiedUserSupports =
    unifiedSnapshot?.userSupportCountByUid[user.id] ?? fallbackWeeklyBuzz;
  const unifiedUserDaily = unifiedSnapshot?.userDailyCountByUid[user.id] ?? 0;
  const unifiedUserHoney = unifiedSnapshot?.userHoneyByUid[user.id] ?? 0;

  const rawProfile = profile as Partial<UserProfile> | null;
  const userMeta = extractGsaUserMeta(rawProfile?.social_links);
  const ownGsaIdUpper = String(rawProfile?.gsa_id ?? "").trim().toUpperCase();
  const orderedMembers = [...publicUserRows]
    .filter((row) => typeof row.uid === "string" && row.uid.trim().length > 0)
    .sort((a, b) => {
      const aTime = new Date(String(a.created_at ?? "2099-01-01")).getTime();
      const bTime = new Date(String(b.created_at ?? "2099-01-01")).getTime();
      if (aTime !== bTime) return aTime - bTime;
      return String(a.uid).localeCompare(String(b.uid));
    });
  const seatIndex = orderedMembers.findIndex((row) => String(row.uid) === user.id);
  const resolvedSeat = seatIndex >= 0 ? seatIndex + 1 : orderedMembers.length + 1;
  const foundingSeatNumber =
    resolvedSeat >= 1 && resolvedSeat <= FOUNDING_MEMBER_LIMIT
      ? resolvedSeat
      : null;

  let verifiedRecruitCount = 0;
  if (ownGsaIdUpper.length >= 3) {
    for (const row of publicUserRows) {
      if (String(row.uid ?? "") === user.id) continue;
      if (extractGsaUserMeta(row.social_links).referredBy === ownGsaIdUpper) {
        verifiedRecruitCount += 1;
      }
    }
  }
  const myUniversityEntry =
    unifiedSnapshot?.topUniversities.find((entry) => entry.is_my_university) ?? null;
  const myBossEntry =
    unifiedSnapshot?.topBosses.find((entry) => entry.uid === user.id) ?? null;
  const isThroneSovereign =
    myUniversityEntry?.rank === 1 ||
    (myBossEntry !== null && myBossEntry !== undefined && myBossEntry.rank <= 3);
  const sentCheerToday = userMeta.cheersSent?.find(
    (day) => day.date === bangkokDate,
  )?.uids ?? [];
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
    cheered_today_uids: sentCheerToday,
    daily_streak_count: verifiedStreakCount ?? userMeta.streakCount,
    last_check_in_date: userMeta.lastCheckInDate ?? null,
    pinned_badge_ids: userMeta.pinnedBadgeIds ?? [],
    claimed_achievement_ids: userMeta.claimedAchievementIds ?? [],
    daily_quest_claim_date: userMeta.dailyQuestClaimDate ?? null,
    gacha_honey_spent: userMeta.gachaHoneySpent ?? 0,
    referred_by: userMeta.referredBy ?? null,
    founding_seat_number: foundingSeatNumber,
    verified_recruit_count: verifiedRecruitCount,
    is_throne_sovereign: isThroneSovereign,
    story_share_days: userMeta.storyShareDays ?? [],
    unlocked_badge_count: 0,
    avatar_url: rawProfile?.avatar_url ?? avatarUrl,
    total_supports_all_time: Math.max(
      rawProfile?.total_supports_all_time ?? 0,
      unifiedUserSupports,
    ),
    daily_buzz_count: Math.max(
      rawProfile?.daily_buzz_count ?? 0,
      unifiedUserDaily,
    ),
    last_buzz_date: rawProfile?.last_buzz_date ?? bangkokDate,
    weekly_buzz_earned: Math.max(
      rawProfile?.weekly_buzz_earned ?? 0,
      unifiedUserSupports,
    ),
    weekly_honey_earned: Math.max(
      rawProfile?.weekly_honey_earned ?? 0,
      unifiedUserHoney,
    ),
    honey_spendable: Math.max(
      rawProfile?.honey_spendable ?? 0,
      unifiedUserHoney,
    ),
    weekly_buzz_more: Math.max(
      rawProfile?.weekly_buzz_more ?? 0,
      unifiedUserPts,
    ),
    season_buzz_more: Math.max(
      rawProfile?.season_buzz_more ?? 0,
      unifiedUserPts,
    ),
    created_at: rawProfile?.created_at ?? new Date().toISOString(),
    updated_at: rawProfile?.updated_at ?? new Date().toISOString(),
  };

  const campaignWeek = Number(
    rawWalletRow?.current_campaign_week ?? CURRENT_CAMPAIGN_WEEK,
  );
  const fallbackBacklogCount = myClips.filter(
    (c) =>
      (c.week_id === weekId || c.week_id.startsWith("BACKLOG-W")) &&
      typeof c.mission_week === "number" &&
      c.mission_week < campaignWeek,
  ).length;

  const resolvedWeeklyBuzz = Math.max(
    Number(rawWalletRow?.weekly_buzz_earned ?? 0),
    fallbackWeeklyBuzz,
    unifiedUserSupports,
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
    daily_buzz_count: Math.max(
      Number(rawWalletRow?.daily_buzz_count ?? 0),
      unifiedUserDaily,
    ),
    daily_buzz_limit: DAILY_BUZZ_CAP,
    weekly_buzz_earned: resolvedWeeklyBuzz,
    weekly_honey_earned: Math.max(
      Number(rawWalletRow?.weekly_honey_earned ?? 0),
      safeProfile.weekly_honey_earned ?? 0,
    ),
    honey_spendable: Math.max(0, Math.max(
      Number(rawWalletRow?.honey_spendable ?? 0),
      safeProfile.honey_spendable ?? 0,
    ) - Math.max(0, userMeta.gachaHoneySpent ?? 0)),
    same_uni_honey_this_week: Number(
      rawWalletRow?.same_uni_honey_this_week ?? 0,
    ),
    weekly_buzz_more: Math.max(
      Number(rawWalletRow?.weekly_buzz_more ?? 0),
      unifiedUserPts,
    ),
    season_buzz_more: Math.max(
      Number(rawWalletRow?.season_buzz_more ?? 0),
      unifiedUserPts,
    ),
    backlog_submitted_this_week: resolvedBacklogSubmitted,
    backlog_limit: Number(rawWalletRow?.backlog_limit ?? BACKLOG_WEEKLY_LIMIT),
    backlog_unlocked_tickets: backlogTickets.unlockedCount,
    backlog_unlocked: backlogTickets.remainingUnlockedCount > 0,
  };

  const achievementWallet: WalletSummary = {
    ...initialWallet,
    daily_buzz_count: Number(rawWalletRow?.daily_buzz_count ?? 0),
    weekly_buzz_earned: Number(rawWalletRow?.weekly_buzz_earned ?? 0),
    weekly_honey_earned: Number(rawWalletRow?.weekly_honey_earned ?? 0),
    honey_spendable: Number(rawWalletRow?.honey_spendable ?? 0),
    weekly_buzz_more: Number(rawWalletRow?.weekly_buzz_more ?? 0),
    season_buzz_more: Number(rawWalletRow?.season_buzz_more ?? 0),
    backlog_submitted_this_week: Number(
      rawWalletRow?.backlog_submitted_this_week ?? 0,
    ),
  };

  const verifiedUnlockedBadgeCount = evaluateUserAchievements({
    profile: safeProfile,
    wallet: achievementWallet,
    myClips,
    weeklySupportCount: fallbackWeeklyBuzz,
    feedbackSubmittedCount,
    retroRescuedCount,
    dethronedKingCount,
    referralCount: verifiedRecruitCount,
    gachaBadgeIds,
  }).filter((badge) => badge.unlocked).length;
  const profileWithVerifiedBadgeCount = {
    ...safeProfile,
    unlocked_badge_count: verifiedUnlockedBadgeCount,
  };

  const myClipsWithAvatar: ClipItem[] = myClips.map((c) => ({
    ...c,
    creator_avatar_url: c.creator_avatar_url || safeProfile.avatar_url,
  }));

  return (
    <AppShellLoader
      initialProfile={profileWithVerifiedBadgeCount}
      initialMyClips={myClipsWithAvatar}
      initialWeeklySupportCount={initialWallet.weekly_buzz_earned}
      initialWallet={initialWallet}
      initialKudosCount={initialKudosCount}
      initialEquippedFrame={
        userMeta.equippedFrame === "throne-sovereign" && !isThroneSovereign
          ? "none"
          : userMeta.equippedFrame
      }
      weekId={weekId}
    >
      {children}
    </AppShellLoader>
  );
}
