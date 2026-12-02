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
import { extractGsaUserMeta, resolveMemberRole } from "@/lib/gsa-meta";
import { FOUNDING_MEMBER_LIMIT } from "@/lib/avatar-frames";
import { fetchAllPublicUsers } from "@/lib/public-users";
import { computeUnifiedScoringSnapshot } from "@/lib/scoring";
import { syncOwnSupportStatsToPublicMeta } from "@/lib/sync-self-stats";
import { AppShellLoader } from "@/components/shell/AppShellLoader";
import type {
  ClipItem,
  UserPrestigeSummary,
  UserProfile,
  WalletSummary,
} from "@/types/buzz";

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

  // Mirror caller's own verified supports/honey into globally readable `_gsa_meta`
  // so every other ambassador immediately sees identical universal scores even under strict supports RLS.
  await syncOwnSupportStatsToPublicMeta(supabase, user.id);

  let myClips: ClipItem[] = [];
  let fallbackWeeklyBuzz = 0;
  let initialKudosCount = 0;
  let rawWalletRow: Partial<WalletSummary> | null = null;
  let unifiedSnapshot: Awaited<
    ReturnType<typeof computeUnifiedScoringSnapshot>
  > | null = null;
  let publicUserRows: Array<Record<string, unknown>> = [];

  try {
    const [
      myClipsRes,
      weeklySupportRes,
      kudosCountRes,
      walletRes,
      snap,
      pubUsers,
    ] = await Promise.all([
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
      computeUnifiedScoringSnapshot(supabase, user.id),
      fetchAllPublicUsers(supabase),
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
  const ownGsaIdUpper = String(rawProfile?.gsa_id ?? "").trim().toUpperCase();

  // Compute server-truth Prestige Summary (Founding 100 Seat, Verified Recruits, Throne Sovereign)
  const orderedMembers = [...publicUserRows]
    .filter((r) => typeof r.uid === "string" && r.uid.trim().length > 0)
    .sort((a, b) => {
      const ta = new Date(String(a.created_at ?? "2099-01-01")).getTime();
      const tb = new Date(String(b.created_at ?? "2099-01-01")).getTime();
      if (ta !== tb) return ta - tb;
      return String(a.uid).localeCompare(String(b.uid));
    });
  const seatIndex = orderedMembers.findIndex((r) => String(r.uid) === user.id);
  const resolvedSeat = seatIndex >= 0 ? seatIndex + 1 : orderedMembers.length + 1;
  const foundingSeatNumber =
    resolvedSeat >= 1 && resolvedSeat <= FOUNDING_MEMBER_LIMIT
      ? resolvedSeat
      : null;

  let verifiedRecruitCount = 0;
  if (ownGsaIdUpper.length >= 3) {
    for (const r of publicUserRows) {
      if (String(r.uid ?? "") === user.id) continue;
      const ref = extractGsaUserMeta(r.social_links).referredBy;
      if (ref && ref === ownGsaIdUpper) {
        verifiedRecruitCount += 1;
      }
    }
  }

  const myUniEntry =
    unifiedSnapshot?.topUniversities.find((u) => u.is_my_university) ?? null;
  const myBossEntry =
    unifiedSnapshot?.topBosses.find((b) => b.uid === user.id) ?? null;
  const myUniversityRank = myUniEntry ? myUniEntry.rank : null;
  const myBossRank = myBossEntry ? myBossEntry.rank : null;
  const isThroneSovereign =
    myUniversityRank === 1 || (myBossRank !== null && myBossRank <= 3);

  const userMeta = extractGsaUserMeta(rawProfile?.social_links);
  const initialPrestige: UserPrestigeSummary = {
    foundingSeatNumber,
    totalMemberCount: Math.max(orderedMembers.length, resolvedSeat),
    verifiedRecruitCount,
    isThroneSovereign,
    myUniversityRank,
    myBossRank,
    treeFertilizerPoured: userMeta.treeFertilizerPoured ?? 0,
    pinnedBadgeIds: userMeta.pinnedBadgeIds ?? [],
    claimedAchievementIds: userMeta.claimedAchievementIds ?? [],
    streakCount: userMeta.streakCount ?? 0,
    lastCheckInDate: userMeta.lastCheckInDate ?? null,
    gachaHoneySpent: userMeta.gachaHoneySpent ?? 0,
    storyShareDays: userMeta.storyShareDays ?? [],
    dailyQuestClaimDate: userMeta.dailyQuestClaimDate ?? null,
    serverBonusPoints: userMeta.bonusPoints ?? 0,
  };

  const rawEquipped = userMeta.equippedFrame ?? "none";
  const resolvedEquippedFrame =
    rawEquipped === "throne-sovereign" && !isThroneSovereign
      ? "none"
      : rawEquipped;

  const grossWeeklyHoney = Math.max(
    Number(rawWalletRow?.weekly_honey_earned ?? 0),
    rawProfile?.weekly_honey_earned ?? 0,
    unifiedUserHoney,
  );
  const grossSpendableHoney = Math.max(
    Number(rawWalletRow?.honey_spendable ?? 0),
    rawProfile?.honey_spendable ?? 0,
    grossWeeklyHoney,
  );
  const serverSpendableHoney = Math.max(
    0,
    grossSpendableHoney - (userMeta.gachaHoneySpent ?? 0),
  );

  const resolvedRole = resolveMemberRole({
    gsaId: rawProfile?.gsa_id,
    rawSocialLinks: rawProfile?.social_links,
    university: rawProfile?.university,
    nickname: rawProfile?.nickname,
  });

  const safeProfile: UserProfile = {
    uid: rawProfile?.uid ?? user.id,
    email: rawProfile?.email ?? user.email ?? "",
    gsa_id: rawProfile?.gsa_id ?? null,
    member_role: resolvedRole,
    nickname: rawProfile?.nickname ?? null,
    university: rawProfile?.university ?? null,
    social_handle: rawProfile?.social_handle ?? null,
    social_links: sanitizeSocialLinks(
      rawProfile?.social_links,
      rawProfile?.social_handle,
    ),
    avatar_url: rawProfile?.avatar_url ?? avatarUrl,
    equipped_frame: resolvedEquippedFrame,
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
    weekly_honey_earned: grossWeeklyHoney,
    honey_spendable: serverSpendableHoney,
    weekly_buzz_more: unifiedUserPts,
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
    weekly_honey_earned: grossWeeklyHoney,
    honey_spendable: serverSpendableHoney,
    same_uni_honey_this_week: Number(
      rawWalletRow?.same_uni_honey_this_week ?? 0,
    ),
    // Single universal score identical across Hub, Profile, League & every browser
    weekly_buzz_more: unifiedUserPts,
    season_buzz_more: Math.max(
      Number(rawWalletRow?.season_buzz_more ?? 0),
      unifiedUserPts,
    ),
    backlog_submitted_this_week: resolvedBacklogSubmitted,
    backlog_limit: Number(rawWalletRow?.backlog_limit ?? BACKLOG_WEEKLY_LIMIT),
    backlog_unlocked_tickets: backlogTickets.unlockedCount,
    backlog_unlocked: backlogTickets.remainingUnlockedCount > 0,
  };

  const myClipsWithAvatar: ClipItem[] = myClips.map((c) => ({
    ...c,
    creator_avatar_url: c.creator_avatar_url || safeProfile.avatar_url,
  }));

  return (
    <AppShellLoader
      initialProfile={safeProfile}
      initialMyClips={myClipsWithAvatar}
      initialWeeklySupportCount={initialWallet.weekly_buzz_earned}
      initialWallet={initialWallet}
      initialKudosCount={initialKudosCount}
      initialPrestige={initialPrestige}
      weekId={weekId}
    >
      {children}
    </AppShellLoader>
  );
}
